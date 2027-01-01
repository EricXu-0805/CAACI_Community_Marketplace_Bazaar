# RUNBOOK

Operational procedures for production. Each section is a self-contained
recipe that should work on a 3 a.m. wake-up with no context except this
file. If you're adding a new procedure, optimize for the
"phone-screen-while-half-asleep" reader: copy-paste-able commands,
explicit pre-conditions, an "if it goes wrong" exit.

> **Start here:** [TL;DR](#tldr) → [Common emergencies](#common-emergencies)
>
> Detailed procedures below are alphabetical by topic, not by frequency.

## TL;DR

| When this happens | Jump to |
|---|---|
| Sentry fired an error alert | [Sentry alert response](#sentry-alert-response) |
| Admin left / token might be leaked | [Admin token revocation](#admin-token-revoke) |
| Production is down | [Deploy rollback](#deploy-rollback) |
| Suspect DB corruption | [Backup & restore](#backup--restore) |
| `/api/data-retention` cron returns 503 | [Ephemeral data retention](#ephemeral-data-retention) |
| Privileged Supabase key leaked | [Privileged key incident / rotation](#privileged-supabase-key-incident--rotation) |
| New admin needs access | [Admin token mint](#admin-token-mint) |
| Need to ship a hotfix to prod fast | [Hotfix deploy](#hotfix-deploy) |
| Community P3 is released; reply notices were turned on in both databases (2026-12-12) | [Reply notice switch](#reply-notice-switch) |
| Community P4.6 is released; member events were turned on in both databases (2026-12-18) | [Member events switch](#member-events-switch) |

## Common emergencies

### Production is down (5xx everywhere)

1. **Vercel** → Deployments → check status of latest production deploy.
   - If "Failed" → see [Deploy rollback](#deploy-rollback).
   - If "Ready" but site dead → check [Sentry](https://sentry.io) for a flood of errors,
     and **Supabase Dashboard → Health** for DB outage / connection pool exhaustion.
2. **Vercel** → Functions → look for spikes in 5xx on `/api/admin`, `/api/share`, `/api/translate`.
3. **Supabase** → SQL Editor → `SELECT now() - pg_postmaster_start_time();` (sanity check
   the DB responds at all).
4. If still unclear, redeploy known-good: Vercel → pick a green deploy from 24h ago →
   "Promote to Production".

### A specific user reports their account is broken

1. Get their email or `profiles.id`.
2. SQL Editor:
   ```sql
   SELECT
     u.id,
     u.email,
     p.nickname,
     p.suspension_level,
     p.suspended_until,
     p.shadow_banned,
     p.warning_count,
     u.created_at
   FROM auth.users AS u
   JOIN public.profiles AS p ON p.id = u.id
   WHERE lower(u.email) = lower('their@email');
   ```
3. Check `admin_audit_log` for any recent admin actions on this user.
4. If suspended in error → Admin dashboard → Suspensions → "Lift suspension" with reason.

## Admin token mint

> When: a new admin needs dashboard access, or an existing admin lost their token.
> Who can run: an approved operator who already holds an **owner** token for
> the exact target deployment. The regular CLI never accepts a Supabase secret
> or service-role key and cannot bootstrap the first owner.

```bash
export ADMIN_API_ORIGIN=https://staging.example.edu
export ADMIN_TOKEN="<existing-owner-token-from-approved-vault>"
ADMIN_PROFILE_ID="<independently-verified-public.profiles-id-uuid>"

# Dry-run: validates caller + local inputs; it does not generate a credential.
# Use an approved staging case first.
node scripts/admin-token-mint.mjs \
  --admin-id "$ADMIN_PROFILE_ID" \
  --role operator \
  --expires-days 90 \
  --case-id "SEC-2026-001" \
  --approval-ref "change-1234"

# Apply only after reviewing the dry-run and approval. The absolute output
# path must be on an encrypted, access-controlled operator device.
node scripts/admin-token-mint.mjs \
  --admin-id "$ADMIN_PROFILE_ID" \
  --role operator \
  --expires-days 90 \
  --case-id "SEC-2026-001" \
  --approval-ref "change-1234" \
  --output-file /absolute/private/path/admin-token-recovery.json \
  --apply
```

The default role is the least-privileged moderation `operator`; expiry defaults
to 90 days. Operator/security-admin accept 1–365 whole days; owner accepts
2–365, and the database independently requires more than 24 hours of remaining
recovery life. The API, not the CLI,
derives the immutable name/email snapshot from the authoritative
`public.profiles` row selected by `--admin-id`. `--name` and `--email` are
rejected. A privileged role must be repeated explicitly:

```bash
node scripts/admin-token-mint.mjs --admin-id "$ADMIN_PROFILE_ID" --role security_admin --confirm-privileged-role security_admin --expires-days 90 --case-id "SEC-2026-002" --approval-ref "change-1235" --output-file /absolute/private/path/security-admin-recovery.json --apply
node scripts/admin-token-mint.mjs --admin-id "$ADMIN_PROFILE_ID" --role owner --confirm-privileged-role owner --expires-days 90 --case-id "SEC-2026-003" --approval-ref "change-1236" --output-file /absolute/private/path/owner-recovery.json --apply
```

Maintain two verified owner tokens with overlapping validity. Recovery health
counts only tokens whose attached profile remains active, which have completed
at least one successful authorization (`last_used_at` is set), and which have no
expiry or at least 24 hours remaining. The admin Tokens tab separates
unverified and near-expiry owners; neither counts as recovery-capable. Verify
the replacement in a separate session against the exact deployment before
revoking or allowing the previous owner token to expire.

`--admin-id` is required: the tool rejects a malformed UUID and verifies the
exact `public.profiles` row server-side before writing. Confirm the operator
identity and profile ID over an independent trusted channel; never infer them
from a mutable display name or email alone. Every apply requires a case ID,
approval reference, and one idempotency key. The lifecycle write, actor
attribution, identity snapshot, case metadata, result, and required audit row
commit atomically through `/api/admin`.

The CLI never writes plaintext to stdout. `--output-file` must be an absolute,
non-existing path; it is created as a mode-`0600` JSON recovery manifest that
contains the credential **and** immutable request/idempotency fields, so treat
the whole file as a secret. It is file- and directory-synced before dispatch.
A definitive non-conflict rejection removes it; a 409, transport/5xx, or
otherwise unknown outcome retains it after one automatic identical retry.
Do not generate another token or key; resume the exact operation with:

```bash
node scripts/admin-token-mint.mjs \
  --resume-file /absolute/private/path/admin-token-recovery.json \
  --apply
```

Do not add identity/role/case/expiry flags on resume: the manifest owns the
immutable request. Resume also requires the exact original owner `ADMIN_TOKEN`
because the database idempotency ledger is scoped to that actor token; a
replacement owner token fails closed and leaves the manifest intact. A replay
2xx is followed immediately by authoritative reconciliation of the manifest
hash. Only the same attached, unrevoked, unexpired token ID is a confirmed
success; missing, mismatched, inactive, detached, or unavailable state exits
nonzero, retains the manifest, and must not be vaulted. After active-state
confirmation, import its token into the approved vault and securely remove the
local manifest.

The token starts with `iam_admin_`, but that prefix is **not** an automatic
GitHub secret-scanning guarantee. Configure a custom secret pattern for
`iam_admin_[A-Za-z0-9_-]{43}`, verify that scanning and push protection are
enabled for this repository, and test the rule with a synthetic value. The
admin pastes the real token into the dashboard unlock prompt. The
release-candidate dashboard keeps it only in page memory: refresh, navigation,
closing the tab, or sign-out clears it.

The dashboard may durably retain only an opaque write receipt (intent hash,
UUID idempotency key, timestamps). A 2xx receipt is consumed only after the UI
or an authoritative GET has applied it. A crash, refresh failure, or uncertain
transport preserves the receipt and locks unrelated writes. Re-enter a verified
owner token to perform the recovery panel's read-only reconciliation GET; an
operator cannot bypass the barrier and recovery never issues a new POST.

Staging and production are separate approval scopes. Rehearse with a staging
caller/token, staging case, staging origin, and disposable target first. A
production apply requires the production change approval, verified production
origin and caller, target/role/expiry review, and an independent second reviewer
for privileged issuance. If no valid owner token exists, stop: initial bootstrap
is a separately controlled external break-glass procedure. Do not turn the
regular CLI into a service-key/direct-SQL bypass.

## Admin token revoke

> When: an admin left the team, lost their device, or their token might
> be leaked. Revocation is a terminal lifecycle action; mint a new token through
> an approved case if the administrator later needs access again.
> Who can run: an approved security-admin or owner holding a valid token for
> the exact target deployment. The CLI uses only the audited `/api/admin`
> boundary; it never accepts a Supabase secret/service-role key.

```bash
export ADMIN_API_ORIGIN=https://staging.example.edu
export ADMIN_TOKEN="<existing-security-admin-or-owner-token-from-approved-vault>"
TOKEN_ID="<exact-token-row-uuid-from-inventory>"
ADMIN_PROFILE_ID="<reviewed-authoritative-profiles-uuid>"
REVOCATION_IDEMPOTENCY_KEY="<new-v4-uuid-recorded-in-approved-case>"

# 1. Inventory: see who has active tokens
node scripts/admin-token-revoke.mjs --list

# 2. Full lifecycle inventory: active, expired, and revoked are distinct
node scripts/admin-token-revoke.mjs --list --show-inactive

# 3. Email is a cached snapshot and is dry-run discovery only
node scripts/admin-token-revoke.mjs --email operator@example.edu

# 4a. Revoke one exact token row after dry-run/review
node scripts/admin-token-revoke.mjs --id "$TOKEN_ID" --case-id "SEC-2026-010" --approval-ref "change-1250"
node scripts/admin-token-revoke.mjs --id "$TOKEN_ID" --case-id "SEC-2026-010" --approval-ref "change-1250" --idempotency-key "$REVOCATION_IDEMPOTENCY_KEY" --apply

# 4b. Revoke every unrevoked token (active or expired) for one authoritative
#     profiles UUID, so stale credentials also receive an audited terminal state
node scripts/admin-token-revoke.mjs --admin-id "$ADMIN_PROFILE_ID" --case-id "SEC-2026-011" --approval-ref "change-1251"
node scripts/admin-token-revoke.mjs --admin-id "$ADMIN_PROFILE_ID" --case-id "SEC-2026-011" --approval-ref "change-1251" --idempotency-key "$REVOCATION_IDEMPOTENCY_KEY" --apply
```

Without `--apply` the script is a dry-run — prints what it would do, doesn't
touch the DB. `--email --apply` is deliberately rejected: email is only the
issuance-time snapshot and is not authoritative identity. Review the returned
`admin_id`, then apply by exact `--id` or `--admin-id`. Snapshot email matching
is case-insensitive; if it maps to multiple `admin_id` values, the CLI warns and
each identity must be reviewed separately. Each apply requires a
case ID and approval reference. Record an explicit operation UUID with the
approved case and pass it as `--idempotency-key`; if the outcome is unknown,
retry/reconcile only the same request and key. `--admin-id` includes expired but
not-yet-revoked rows so stale credentials receive an audited revocation.

`--list --show-inactive` is token inventory, **not audit history**. Review the
dashboard Audit log plus the approved case record for `token_issued` and
`token_revoked` actor/case/approval evidence. Use a staging rehearsal before a
production revocation; production requires an approved incident/change,
verified production origin/caller/target, and a second reviewer when owner
continuity could be affected. Never revoke the last verified owner before its
replacement has unlocked the exact production deployment.

## Backup & restore

### Managed backups

Confirm the project's current plan and actual restore window in
**Dashboard → Database → Backups** before relying on it. Supabase currently
documents daily backups for Pro (7 days), Team (14 days), and Enterprise (up
to 30 days); PITR is a separate option. Free projects need an independent
logical-backup process. See the live
[Supabase backup documentation](https://supabase.com/docs/guides/platform/backups)
rather than assuming this runbook reflects a future plan change.

Database backups cover database rows and Storage metadata, **not the object
bytes stored through the Storage API**. Back up required bucket objects through
a separate, tested process. Restoring a database backup cannot resurrect an
object that was deleted from Storage after the backup point.

### Manual snapshot (before risky migration)

Use Supabase's filtered dump commands instead of raw `pg_dump`, which can
include managed internal schemas/roles and fail on restore:

```bash
# Connection string from Dashboard → Project Settings → Database → URI.
# Run from an encrypted, access-controlled operator device.
supabase db dump --db-url "$SUPABASE_DB_URL" \
  -f backups/$(date +%Y%m%d_%H%M)_roles.sql --role-only
supabase db dump --db-url "$SUPABASE_DB_URL" \
  -f backups/$(date +%Y%m%d_%H%M)_schema.sql
supabase db dump --db-url "$SUPABASE_DB_URL" \
  -f backups/$(date +%Y%m%d_%H%M)_data.sql --data-only --use-copy
```

Record checksums and perform a restore drill into an isolated target. The
repository ignores `backups/`, but ignore rules are not encryption: move the
files to the approved encrypted backup store, remove local temporary copies,
and **never commit or chat-send a dump**. Back up Storage object bytes
separately and reconcile them against the database object manifest.

The listing search migration also owns `search_private` (composite types,
scoring functions, derived rows, RLS and sync triggers) and the `intarray`
extension installed there. A hand-written schema allowlist must include it.
After restoring, run `VERIFY_20260914_cached_listing_search.sql`; do not make
this schema a Data API exposure or restore only the public search RPC bodies.
Rebuild the derived fields transactionally after changes to pg_trgm, ICU or
the database collation, and verify against the original ranking before use.
The repository's local synthetic listing recovery drill now includes the cache;
it does not replace hosted Auth/Storage/backup-point recovery evidence.

### Copy of the public photos

Database backups leave out the photo bytes, so copy the public bucket with
members' photos (`item-images`) separately:

```bash
# Reads only. Run on the owner's machine, linked to production.
DEST="/path/on/the/encrypted/disk/item-images-$(date +%Y%m%d_%H%M)"
supabase storage cp -r ss:///item-images "$DEST" --experimental
find "$DEST" -type f | wc -l
```

If the copy ends with an error, or `find "$DEST" -type f -size 0` prints a
file, it is not whole: start again with a new folder and keep the previous
copy.

Compare the number with
`supabase storage ls -r ss:///item-images --experimental | wc -l`. A photo
added or deleted meanwhile changes the number: count both again. Open ten
files, and only then delete the previous copy: a photo deleted by its owner
leaves the copy within a month. Run it once before the site is announced,
then monthly. Never copy `chat-media` or `moderation-evidence`. The pictures
in `banners` are not in this copy; the owner who uploaded them keeps the
originals. The first run has yet to prove the command.

### Settings outside the database

These settings live outside the database, so no database backup holds them.
Where they are written down:

- [ENV_CHECKLIST: Supabase Auth — manual dashboard setup](ENV_CHECKLIST.md#supabase-auth--manual-dashboard-setup-not-env-vars)
- [Email templates](supabase/email-templates/README.md)
- [Support email](docs/admin/SUPPORT_EMAIL.md)
- [Creating the alert rule](#creating-the-alert-rule-do-this-once-before-launch)

Not written down anywhere yet: the rate limits of signing in, the lifetime of
sessions, and the DNS records of the mail domain. The lifetime of codes has to
match the sentence in both email templates. Their values never
go into this file.

### Restore from automatic backup

This is destructive — it overwrites the live DB. Don't do it without the team's
agreement; you'll lose every row created since the backup point.

1. **Dashboard → Database → Backups** → pick a backup → "Restore".
2. Plan downtime and wait for the Dashboard to report completion; duration
   depends on database size. Reset any custom-role passwords and rebuild
   non-Realtime replication slots/subscriptions if the project uses them.
3. Do **not** run a blind `supabase db push` in this repository. The production
   ledger and actual schema are known to have drifted, and legacy versions 014
   and 015 collide. Re-run the release's read-only schema/ledger inventory and
   PRECHECK files, then apply only the reviewed, uniquely versioned migration
   tail whose VERIFY/REGRESSION set passed in staging.
4. Reconcile Storage objects separately; the database restore restores only
   their metadata.

### Restore from a manual logical dump (last resort)

Never `DROP SCHEMA public CASCADE` on a managed production project as an
improvised restore. It can destroy application objects while leaving Auth,
Storage metadata, grants, extensions, and managed schemas inconsistent.

1. Create an isolated Supabase project or local recovery environment with a
   compatible Postgres version and extensions.
2. Restore the filtered role/schema/data dumps there using Supabase's current
   [restore guidance](https://supabase.com/docs/guides/self-hosting/restore-from-platform).
3. Run schema, RLS/ACL, migration, Auth, Storage-manifest, and application
   acceptance checks against the isolated target.
4. Make production recovery/cutover a separately reviewed change with an
   explicit maintenance window and rollback point. Do not point the app at the
   recovered target until Auth/Storage identity and object consistency are
   proven.

### Local Storage file-backend snapshots

For a self-hosted **file backend**, object bytes alone are insufficient. Storage
also reads Linux extended attributes, including `user.supabase.content-type`
and `user.supabase.cache-control`. The BusyBox `cp -a` in the tested Storage
image did not preserve these attributes: copied files had matching byte hashes,
but public and authenticated downloads failed with HTTP 500 / `ENODATA`.
This procedure applies to local file volumes, not managed Supabase or S3 object
backups.

1. Quiesce source writers and snapshot the database and object volume at the
   same application recovery point. Keep the source read-only and the target
   service stopped. Use an empty, separate destination volume.
2. Run the helper below inside the exact Storage image used by the recovery
   environment. It uses that image's installed `fs-xattr`; do not add it to the
   web application's dependencies. The example version was integration-tested;
   revalidate after changing the Storage image/backend.

```bash
# Set these to the reviewed, existing local volumes before running.
: "${SOURCE_VOLUME:?Set the quiesced source volume}"
: "${DESTINATION_VOLUME:?Set a separate empty recovery volume}"
docker volume inspect "$SOURCE_VOLUME" "$DESTINATION_VOLUME" >/dev/null
docker run --rm --network none --user 0:0 \
  --mount "type=volume,source=$SOURCE_VOLUME,target=/source,readonly" \
  --mount "type=volume,source=$DESTINATION_VOLUME,target=/destination" \
  --mount "type=bind,source=$PWD/scripts/copy-storage-file-backend.mjs,target=/app/copy-storage-file-backend.mjs,readonly" \
  --entrypoint node public.ecr.aws/supabase/storage-api:v1.58.1 \
  /app/copy-storage-file-backend.mjs /source /destination
```

The helper refuses nonempty/overlapping paths, symlinks, non-regular files and
objects missing required metadata. It copies file bytes and extended attributes,
preserves ownership/mode/timestamps, checks SHA-256 of both bytes and attributes,
and checks for source-file changes during copying. These checks do not replace
quiescing writers. Its JSON receipt omits object names and attribute values.
On any failure, keep the target offline; inspect or discard only that failed
recovery target and retry into a new empty one. It does not undo a partial copy.

3. Start Auth, REST and Storage against the restored database/volume. Verify
   password login, a session refresh issued before the snapshot, member-only
   chat history, anonymous search, public and private object downloads with
   matching hashes, denied cross-owner access and a fresh owner upload.
   Corroborate generic 500 errors using the exact request's logs and unchanged
   data; a server error alone is not evidence that authorization worked.
4. Record the complete recovery duration and cleanup result. A fast database
   import step or byte-copy receipt alone is not service recovery or RTO proof.

## Ephemeral data retention

> When: the hourly `/api/data-retention` cron returns 503, or immediately after
> deploying its migration/route. This sweep covers only expired operational
> rows; it is not the legal retention policy for trust-and-safety evidence.

Pre-conditions:

1. `20260718150000_ephemeral_data_retention.sql` was applied only after its
   read-only PRECHECK passed.
2. `_ops/VERIFY_20260718_ephemeral_data_retention.sql` passes.
3. Vercel has `CRON_SECRET`, `SUPABASE_URL`, and
   `SUPABASE_SECRET_KEY` in the target environment. The legacy
   `SUPABASE_SERVICE_ROLE_KEY` name is accepted only as a rolling fallback.

Manually invoke the same authenticated path (do not call the privileged RPC
from a browser or paste the service-role key into curl):

```bash
curl -i https://illinimarket.com/api/data-retention \
  -H "Authorization: Bearer $CRON_SECRET"
```

Interpret the response:

- `200 {"success":true,...}`: the capped batch loop completed and no eligible
  backlog remains.
- `401`: header/secret mismatch. Confirm an exact `Bearer <secret>` header and
  rotate the secret if exposure is suspected.
- `503 retention_backlog_pending`: one invocation completed its cap of five
  1,000-row-per-relation transactions (at most 5,000 per relation), but
  eligible rows remain. Wait the returned `Retry-After` (600 seconds), run the
  endpoint again, and keep the incident open until it returns 200.
- `503 retention_unavailable` / `not_configured`: migration/RPC, environment,
  network, timeout, or response-contract failure. Check Vercel function status
  and the read-only VERIFY script; never compensate with an ad-hoc broad
  `DELETE`.

If backlog persists, these read-only counts locate the class without exposing
emails, bucket keys, trace ids, or content:

```sql
SELECT
  (SELECT count(*) FROM public.edge_rate_limits
    WHERE window_start <= now() - interval '7 days') AS expired_rate_buckets,
  (SELECT count(*) FROM public.illini_verifications
    WHERE expires_at <= now()) AS expired_pending_codes,
  (SELECT count(*) FROM public.wechat_media_checks
    WHERE created_at < now() - interval '7 days') AS dead_media_mappings;
```

The sweep must not be expanded to `reports`, moderation snapshots,
`suspensions`, appeals, account-deletion tombstones, or `admin_audit_log`
without a separately approved product/legal retention specification and
migration. The hourly ceiling is 120,000 deleted rows per relation per day;
repeated backlog responses mean incoming eligible volume is approaching or
exceeding capacity and require a reviewed capacity/schema change.

## Deploy rollback

### Production is broken because of the latest deploy

1. **Vercel → Deployments** → find a green production deploy from
   ≤ 24 h ago.
2. ⋯ menu → "Promote to Production".
3. Within 30 s the alias `illinimarket.com`
   points back at the older bundle. No redeploy needed.
4. Push a `revert` commit on `main` so the next deploy doesn't re-break:
   ```bash
   git revert <bad_sha>
   git push
   ```

### A specific migration broke the DB

Migrations don't auto-rollback. You have two choices:

1. **Forward fix:** write a unique UTC timestamp migration such as `20260718173000_fix_<broken_thing>.sql` that reverses the change,
   apply normally. Preferred.
2. **Restore from backup:** see above. Loses any data written between the
   broken migration and now.

## Schema-coupled release order

> When: a PR changes a frontend constant that the database validates —
> the consent bundle version is the one that has already burned us.

Merging to `main` deploys nothing: vercel.json turns Git deployments off, and the
frontend reaches users only through a supervised H5 release; no CI step applies
`supabase/migrations` to production either. A PR that ships a new constant and
its migration together can therefore still land *half* of itself at release time.

**2026-08-06.** #221 advanced the consent bundle to `2026-08-01`. Its migration
`20260801082650` stayed unapplied, so production's `record_consent` still
accepted `2026-07-18` only. Every signed-in user was routed to the re-consent
screen, every acceptance came back `22023 invalid_version`, and there was no way
out of the loop — existing users and new signups alike. It stayed broken until
the migration was applied by hand.

So, for any schema-coupled change: apply the migration to production **before**
merging the frontend that depends on it, and before the H5 release that carries
it. Expand first, deploy second. Both halves being in the same PR is not the
problem; the order is.

1. Apply the migration to production (Dashboard → SQL Editor, or the Supabase
   MCP `apply_migration`). It must be backward compatible — the currently
   deployed frontend still sends the old value.
2. Verify production accepts both the old and the new value:

   ```sql
   SELECT pg_get_functiondef(p.oid)
   FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'record_consent';
   ```
   The CASE must list the version the frontend is about to send.
3. Only then merge, and only then ship the H5 release that carries it.
4. If that H5 release went out first and users are locked out, this is a production outage:
   apply the migration immediately — that alone restores service, no redeploy
   or revert needed.

**Restricted-account writes (D-49, `20261114015420_restricted_account_writes`).**
The frontend in that PR lets L2–L4 accounts browse again. That is only safe once
the database refuses their writes, so the same order applies, on both projects:

0. Confirm `20261112120000_community_post_topics` is already applied on this
   project and its VERIFY passes. Without it the D-49 PRECHECK stops with
   `restricted_account_writes_column_missing`.
1. Run `supabase/_ops/PRECHECK_20261114015420_restricted_account_writes.sql`
   on staging, apply the migration, then run
   `supabase/_ops/VERIFY_20261114015420_restricted_account_writes.sql`. Both must
   return no rows and raise nothing. Apply it in a low-traffic window if you can:
   it briefly locks 10 tables, including an ACCESS EXCLUSIVE lock on
   `storage.objects`. If it stops on `lock_timeout` or a deadlock, the whole
   transaction rolls back, so simply run it again.
2. Repeat step 1 on production.
3. Only then merge the frontend. Until then the current gate (every active
   L2–L5 account goes to the suspended page) stays live.
4. If the frontend merged first, restricted accounts can browse and their
   writes still go through until the migration is applied: apply it at once.
   Removing the two new `storage.objects` policies later needs the Dashboard;
   there is no rollback file.

**Community P3 (`20261120100354_community_watch_save_activity`).**
The P3 frontend reads four topic columns this migration adds on every list
(`last_activity_at`, `answered_at`, `is_featured`, `locked_at`) and its topic
page calls `community_post_state`, so the same order applies, staging first
and then production:

0. Confirm `20261114015420_restricted_account_writes` is already applied on
   this project and its VERIFY passes. The P3 PRECHECK stops when the
   restricted-account guard is missing, or when a function it is about to
   reissue is not the one this repository expects.
1. On staging, run
   `supabase/_ops/PRECHECK_20261120100354_community_watch_save_activity.sql`
   (read-only), apply the migration, then run
   `supabase/_ops/VERIFY_20261120100354_community_watch_save_activity.sql`
   (read-only). Neither may raise anything; VERIFY ends with the notice
   `community_reply_notice_switch|enabled=f`. Apply it in a low-traffic window
   if you can: it takes ACCESS EXCLUSIVE locks on `post_comments` and `posts`
   and holds them while it backfills the topics and builds its indexes. It
   waits for a reply that is in flight. A topic or an account being deleted,
   or an administrator takedown, at that moment can deadlock with it, and
   PostgreSQL then rolls back either side. If the migration stops on a
   deadlock (`40P01`) or on `lock_timeout` (`55P03`), the whole transaction
   has rolled back, so simply run it again as it is. If it stops on `57014`
   instead (`statement_timeout`, which line 47 of the migration sets to 60s),
   the whole transaction has rolled back as well, but the same file would
   time out at the same statement, so do not run it again. Note the statement
   the error stopped at, run the read-only
   `SELECT count(*) FROM public.posts;` and
   `SELECT count(*) FROM public.post_comments;`, and give that statement and
   the two counts to the release owner, who decides what happens next.
2. Repeat step 1 on production.
3. Only then merge the frontend and deploy `api/admin`, and release the P3
   Mini Program. If the frontend went out first, the community lists and
   topic pages fail to load until the migration is applied: apply it at once.
4. The migration leaves the reply notice switch off. Turning it on is a
   separate, later step with its own conditions: see "Reply notice switch"
   below. `supabase/_ops/REGRESSION_20261120100354_community_watch_save_activity.sql`
   is for the disposable local replay only and must never run against a
   hosted project.
5. Once `20261120122054_community_events` is applied to a database, this
   VERIFY stops there at `admin_list_moderation_audit_log`, by design: the
   lines in it and in the REGRESSION file that say VERIFY may be run again
   later, or at any time, hold only until then.

**Community P4 (`20261120122054_community_events`).**
This is the application order for the five community migrations. The release
owner follows it on staging and production, using the approved frozen files:

1. Complete the Community P3 procedure above for
   `20261120100354_community_watch_save_activity.sql`, including its PRECHECK
   and VERIFY, before applying the event migrations.
2. Run `supabase/_ops/PRECHECK_20261120122054_community_events.sql`, apply
   `20261120122054_community_events.sql`, then pass
   `supabase/_ops/VERIFY_20261120122054_community_events.sql`.
3. Only after that VERIFY passes, run
   `supabase/_ops/PRECHECK_20261122035253_community_member_events.sql`, apply
   `20261122035253_community_member_events.sql`, then pass
   `supabase/_ops/VERIFY_20261122035253_community_member_events.sql`. Its
   NOTICE must read `community_member_events_switch|enabled=f`.
4. Run `supabase/_ops/PRECHECK_20261123201501_community_event_sync.sql`, apply
   `20261123201501_community_event_sync.sql`, then pass
   `supabase/_ops/VERIFY_20261123201501_community_event_sync.sql`.
5. Run `supabase/_ops/PRECHECK_20261125004742_community_event_sync_cap.sql`,
   apply `20261125004742_community_event_sync_cap.sql`, then pass
   `supabase/_ops/VERIFY_20261125004742_community_event_sync_cap.sql`.
   Its NOTICE reads `community_event_sync_cap_verified`.
   After B, run `VERIFY_20261122035253_community_member_events.sql` again,
   followed by `VERIFY_reply_notice_switch.sql` (both under `supabase/_ops/`).
   Both switch notices must still report `enabled=f`.

After the member-events migration, `VERIFY_20261120122054_community_events.sql` stops
by design with this first error:
`community_events_function_body:private.community_events_member_guard():7eb7680e59995c1dc8e9d754603ed790:this migration`.

After B, `VERIFY_20261123201501_community_event_sync.sql` stops by design
with this first error:
`community_event_sync_function_body:public.apply_caaci_event_snapshot(boolean,jsonb):55227c4b42b7ac90e9b1ba34f274b057`.

Before pull request #380 is merged, its public smoke (`public-smoke` in
`ci.yml`) must run green against a database that has `20261120100354`,
`20261120122054`, `20261122035253`, `20261123201501`, and `20261125004742`
applied and verified: neither the events page (`pages/events/index`)
nor the plaza page as P4 has it (`pages/plaza/index`, which from P4 on also
calls `rpc/list_community_events`) has had its page sweep run against a real
backend.

This condition was met on 2026-11-26: CI run 45765292898 on the reviewed head 8dd4c8c1 passed `public-smoke` against staging after all five migrations had been applied there, and #380 was merged at 06:31:59Z.

`scripts/consent-version-deploy-order-boundary.test.mjs` pins the half CI can
see from the repo alone (the constant must already be accepted by the newest
`record_consent` in the repo). It cannot see any database.

`scripts/verify-deployed-rpcs.mjs` covers the other half — it asks a real
database. For every `supabase.rpc()` call in `app/src`, it posts that call's
argument *names* as nulls and reads the status code. PostgREST resolves a
function by name **and** argument set, so:

| status | meaning |
|---|---|
| `404` | no function of that name takes those arguments — **the gap** |
| `401` | it exists; anon may not call it |
| other `4xx` | it exists; the null arguments were rejected |
| `200` | it exists and ran |

Verified against production on 2026-08-27: a nonexistent name gives 404,
`set_my_email_language` gives 401, and that same function with one parameter
renamed gives 404 — so a signature that drifts is caught, not just a missing
function. A failure names the function and the file that calls it.

It uses the publishable key that already ships inside the browser bundle, so it
needs no new secret and no write access. (PostgREST's OpenAPI document would be
the tidier source, but Supabase answers `/rest/v1/` with `401 Only secret API
keys can be used for this endpoint`, and a lint is not worth a service-role key
in CI.)

Functions revoked from `anon` are refused at the permission gate, so their
bodies never execute. The two anon-callable ones — `search_items_fuzzy` and
`search_posts_fuzzy` — do run, as a `STABLE` search over null terms. Nothing is
written, and `Prefer: tx=rollback` is sent as a second belt.

CI runs it against **staging** on every push to `main`, in the
`authenticated-smoke` job, before the browser starts. Run it against production
yourself whenever a release is schema-coupled:

```bash
SUPABASE_URL=https://lfhvgprfphyfvhidegum.supabase.co \
SUPABASE_PUBLISHABLE_KEY=<the key from the production bundle> \
  node scripts/verify-deployed-rpcs.mjs
```

Two things it deliberately does **not** do. It never claims agreement from an
empty result: a client scan that finds no `.rpc()` calls, or a document with no
`/rpc/` paths, is reported as a broken check rather than a passing one. And it
only compares the RPC surface — a migration that changes a trigger, a policy, or
an accepted *value* (which is exactly what 2026-08-06 was) is invisible to it.
For those, the ordering above and the operator are still the control.

### Community P3+P4 release

Run the complete sequence below in one release operation for each database:
staging first, then production. Use the project definitions already in this
runbook. The release owner applies the reviewed files; this checklist does
not authorize an agent to apply hosted migrations or merge either PR.

This sequence was applied in full on staging (2026-11-26 03:17:42-03:17:50Z) and production (04:43:20-04:43:28Z). Do not run it again on either database.

#### Migration bytes

Files are under `supabase/migrations/`. Remove only the one top-level
`BEGIN;` line and the one top-level `COMMIT;` line shown below before sending
the SQL to the migrations endpoint. Preserve every other byte.

| Migration file | File SHA-256 | BEGIN line | COMMIT line | Sent SQL SHA-256 |
|---|---|---:|---:|---|
| `20261120100354_community_watch_save_activity.sql` | `c2a18ee842128e7943293529ca182a5e714e7ca8f942d5d4d4d5bb9a2ed951bf` | 45 | 1701 | `5df0d6b108651eb97de0ce810a6c8ade675bdf72a216e7e9c6298f645327bcfa` |
| `20261120122054_community_events.sql` | `a8c0e08340203988a04bec5e210a2a1c73a941544ffe272adf754b0e56053a79` | 63 | 1501 | `6c8d4560c57fcf8ea1b9703b3d2b61f0225a68a7d745be5017fbb7842856cb1f` |
| `20261122035253_community_member_events.sql` | `b93ea1edce3ecc2f2a2d4a59fb5b9ed3bbb129f52ed65211ad02cd02e8781bdd` | 6 | 322 | `8e857842517e2f4a10f9bae1f2cb6bf41f667308c15e88305880f2c460381501` |
| `20261123201501_community_event_sync.sql` | `bb2f91e6afcdd7a5be28bcbead4faa7e349bde22c3ca181365a2559b62ed9ce1` | 4 | 148 | `e1c7b92d1d81762ba8b327de62a20d6dfcf30fee530d62af47e3c6c0af9bfdfc` |
| `20261125004742_community_event_sync_cap.sql` | `80395cc72112aa1ac9ff6899e2fe1d264057ae397f27cc5b54209f0e6f3d54d3` | 7 | 133 | `11c176f8ed4e53ae42a5b6ee52729d25bddc651fa73d796f3620f59c972062f9` |

#### SQL client directives

Files are under `supabase/_ops/`. Remove the indicated
`\set ON_ERROR_STOP on` line before sending SQL through the hosted query
endpoint. This is a psql directive, not server SQL.

| PRECHECK or VERIFY file | Remove line |
|---|---:|
| `PRECHECK_20261120100354_community_watch_save_activity.sql` | 12 |
| `VERIFY_20261120100354_community_watch_save_activity.sql` | 5 |
| `PRECHECK_20261120122054_community_events.sql` | 11 |
| `VERIFY_20261120122054_community_events.sql` | 3 |
| `PRECHECK_20261122035253_community_member_events.sql` | 3 |
| `VERIFY_20261122035253_community_member_events.sql` | 5 |
| `PRECHECK_20261123201501_community_event_sync.sql` | 2 |
| `VERIFY_20261123201501_community_event_sync.sql` | 3 |
| `PRECHECK_20261125004742_community_event_sync_cap.sql` | 2 |
| `VERIFY_20261125004742_community_event_sync_cap.sql` | 3 |
| `VERIFY_reply_notice_switch.sql` | 19 |

#### Application steps

Apply each migration once through Supabase's official ledger-aware migrations
endpoint. Its `apply_migration` name is the complete filename stem, for example
`20261120100354_community_watch_save_activity`, not just the timestamp.
The ledger's version records the application time; check the ledger by name
or inspect the objects rather than comparing the version with the filename.
Use a fresh read-only connection for each PRECHECK and each VERIFY, separate
from the connection that applies the migration. The endpoint owns the
migration transaction. Follow the same separation as steps 15-16 of
[the candidate release sequence](#2026-07-candidate-release-sequence).

Each PRECHECK and VERIFY raises an exception at its first failed check, so a run that ends without an error has passed. VERIFY_20261120100354 and VERIFY_20261122035253 print their switch NOTICE before their last checks, so a NOTICE alone is not success. The hosted query endpoint returns rows, not NOTICEs: through it, a step passes when the response is HTTP 200 or 201 with an empty JSON array, and fails on any other response. Before sending a PRECHECK or VERIFY, check that it contains `SET TRANSACTION READ ONLY`, ends in `ROLLBACK;` and contains no `COMMIT;`. `none` below means the file emits no NOTICE.
Do not interleave the two databases or turn either switch on during this
sequence. PRECHECK/VERIFY filenames are under `supabase/_ops/`; APPLY
filenames are under `supabase/migrations/`.

| Step | Operation | File | Expected NOTICE |
|---:|---|---|---|
| 1 | PRECHECK | `PRECHECK_20261120100354_community_watch_save_activity.sql` | none |
| 2 | APPLY | `20261120100354_community_watch_save_activity.sql` | none |
| 3 | VERIFY | `VERIFY_20261120100354_community_watch_save_activity.sql` | `community_reply_notice_switch\|enabled=f` |
| 4 | PRECHECK | `PRECHECK_20261120122054_community_events.sql` | none |
| 5 | APPLY | `20261120122054_community_events.sql` | none |
| 6 | VERIFY | `VERIFY_20261120122054_community_events.sql` | none |
| 7 | PRECHECK | `PRECHECK_20261122035253_community_member_events.sql` | none |
| 8 | APPLY | `20261122035253_community_member_events.sql` | none |
| 9 | VERIFY | `VERIFY_20261122035253_community_member_events.sql` | `community_member_events_switch\|enabled=f` |
| 10 | PRECHECK | `PRECHECK_20261123201501_community_event_sync.sql` | none |
| 11 | APPLY | `20261123201501_community_event_sync.sql` | none |
| 12 | VERIFY | `VERIFY_20261123201501_community_event_sync.sql` | `community_event_sync_verified` |
| 13 | PRECHECK | `PRECHECK_20261125004742_community_event_sync_cap.sql` | none |
| 14 | APPLY | `20261125004742_community_event_sync_cap.sql` | none |
| 15 | VERIFY | `VERIFY_20261125004742_community_event_sync_cap.sql` | `community_event_sync_cap_verified` |
| 16 | VERIFY | `VERIFY_20261122035253_community_member_events.sql` | `community_member_events_switch\|enabled=f` |
| 17 | VERIFY | `VERIFY_reply_notice_switch.sql` | `community_reply_notice_switch\|enabled=f` |

The order is `20261120100354` → `20261120122054` → `20261122035253` →
`20261123201501` → `20261125004742` (B). The last two rows run only after B;
both switches must report `enabled=f`. Do not run VERIFY_A after B as a
success gate. If the hosted tool does not expose NOTICE, run `SELECT singleton, enabled FROM private.community_reply_notice_config;` after steps 3 and 17 and `SELECT singleton, enabled FROM private.community_member_event_config;` after steps 9 and 16; each must return exactly one row with singleton true and enabled false. After step 17, `SELECT pg_catalog.md5(prosrc) FROM pg_catalog.pg_proc WHERE oid = 'public.apply_caaci_event_snapshot(boolean,jsonb)'::regprocedure;` must return `55227c4b42b7ac90e9b1ba34f274b057`.
The public schema preflight can prove A's three functions exist and deny
anonymous execution; it cannot prove B. B requires its own VERIFY.

These are the exact first errors from deliberately running superseded
VERIFY files. They are expected diagnostic results, not release success gates:

- After `20261120122054`, VERIFY_20261120100354:
  `community_watch_save_function_body:public.admin_list_moderation_audit_log(integer,integer,text):720fe81c9d72c7729ce2d184a8a8fd36:this migration`.
- After `20261122035253`, VERIFY_20261120122054:
  `community_events_function_body:private.community_events_member_guard():7eb7680e59995c1dc8e9d754603ed790:this migration`.
- After B, VERIFY_20261123201501:
  `community_event_sync_function_body:public.apply_caaci_event_snapshot(boolean,jsonb):55227c4b42b7ac90e9b1ba34f274b057`.

On merge day, the supervisor changes the bases of #379 and #380 through REST
PATCH. `gh pr edit` fails here on a retired Classic Projects field. Before
any `git merge -s ours`, require `git rev-parse S^{tree}` to equal
`git rev-parse H^{tree}`, and require `git merge-base --is-ancestor H HEAD`
to succeed: H is the reviewed PR head and S its squash commit. Squash without
`--delete-branch`; deleting a base branch closes dependent PRs and they cannot
be reopened. Only the supervisor merges and releases these PRs.

### Checking whether production actually matches the repo

**Do not answer this from `supabase_migrations.schema_migrations`.** That ledger
is incomplete here: migrations applied through the Management API
`/database/query` endpoint execute but write no ledger row. On 2026-08-06
production's ledger held 109 versions against 133 repo files, yet
`guard_moderation_status`, `admin_search_users` and `admin_takedown_content` —
from three of the "missing" migrations — were all live. A ledger diff reports
drift that isn't there and hides drift that is.

Compare objects instead:

```bash
node scripts/schema-drift-probe.mjs
```

It prints one read-only `SELECT` listing every function, trigger, table, view,
index, policy and constraint the repository declares. Paste it into the
Supabase SQL editor for the target project. **An empty result is the pass
condition**; any row is an object the repo expects and the database does not
have.

The 2026-08-06 run against production returned exactly one row,
`delete_wechat_password_credential`, which is expected — see the `IGNORED` map
in that script for why and for when the exemption should be removed.

It compares existence, not shape: an object that exists but whose body, columns
or grants have drifted still reads as present.

### Community campus checks release

Run this sequence once for each database, staging first, then production, after
the Community P3+P4 release above is complete there. One run applies C, then D;
C is never applied alone. The release owner applies the reviewed files; this
checklist does not authorize an agent to apply hosted migrations or merge a PR.
Remove only the lines listed below, apply through the ledger-aware migrations
endpoint under the full filename stem, and send each PRECHECK and VERIFY as its
own read-only request. Before sending a PRECHECK or VERIFY, check that it contains
`SET TRANSACTION READ ONLY`, ends in `ROLLBACK;` and contains no `COMMIT;`. Through it,
a PRECHECK or VERIFY step passes only when the
response is HTTP 200 or 201 and the body is exactly the empty JSON array `[]`; any
other status, any other body or no response fails the step. An APPLY passes only
when the migrations endpoint returns HTTP 200 or 201 and a fresh ledger read then
holds its full filename stem.

This sequence was applied in full on staging (2026-12-12T00:24:29Z) and production
(run started 01:35Z the same day). Do not run it again on either database: its Before
every run requires the reply switch off, which no longer holds, and once the Community
member invisible-text release has run on a database its step 8 stops by design.

#### Migration bytes

| Migration file | File SHA-256 | BEGIN line | COMMIT line | Sent SQL SHA-256 |
|---|---|---:|---:|---|
| `20261127175345_community_campus_checks.sql` | `37ca561a5cc6cb3919e4c11927bd1bfbbfb5005b8fac29b972c0ede7ef7f1eaf` | 5 | 215 | `dbec0a07fad8488cb3a936167231ec1de6b47ac80b7199e5e4b9cf3f6faa210f` |
| `20261207155104_community_campus_manual.sql` | `05adc27e514e7e3c2e9ecc08ff08a1f9b9627b81c4fdf9551b60891e09cf73ed` | 5 | 291 | `3f89d36e9a2cafc827ddb461cf974e5400f3e6105784a968eba0b6944e155fb8` |

#### SQL client directives

| PRECHECK or VERIFY file | Remove line | File SHA-256 | Sent SQL SHA-256 |
|---|---:|---|---|
| `PRECHECK_20261127175345_community_campus_checks.sql` | 2 | `e43023540f17560e8aac8631fcf9fd04c5fa937da61b8e64b62b1e07af088980` | `0499e25c2a7acba04fd432eb92cb04c48289641b030a13a76d8bae6d9cfb6807` |
| `VERIFY_20261127175345_community_campus_checks.sql` | 3 | `d75d5626aa6e9e99b671eb27ad00563cd2c9a875ae1ffb6090189f5d0637b90a` | `3e1b39ff1c5af949536ccad84d8ebe693438b1d2ddd57f2c846a25f1449f5e45` |
| `PRECHECK_20261207155104_community_campus_manual.sql` | 2 | `a199844166e31fb61405cd947da52e2ddf67b041bf1294a201408526fcb5a861` | `3acbbb4fbc860ec21b4435c5c2bd352f0a4f6cbb2116b684fc82144d63bd0375` |
| `VERIFY_20261207155104_community_campus_manual.sql` | 3 | `2ef9161b8348bda5484bdd48772d119ef9b1ddbe192e038712b7b1c12a3356f8` | `f8c9f71c9fc8a9f93f8f89ee1b75ebe351898d670249641b9a0c4219a736e528` |
| `VERIFY_20261125004742_community_event_sync_cap.sql` | 3 | `9100124c52d6c9524b4a28ce24a9bf7b67f0dfc460f8e5f458fc2c4729b36f5d` | `f73ce24d57fc8fa638e82ef66de6efe21e163883afa0e51bbfcc95032851d1e7` |
| `VERIFY_20261122035253_community_member_events.sql` | 5 | `ad6068460143fac194a4e7438e6882a76d4562c3281b8d3e8e088867cef9b223` | `3b0a2f6ce4d6ec7314f8edd81d0b4429cf2be58a1e2b145b5e36acc9057e2566` |
| `VERIFY_reply_notice_switch.sql` | 19 | `5b07b7308f7c825273af387ad15749eac8fc98947730a4bbeb0d67e5e88caa82` | `201b50abd79e145736d32e2ff3682da2d61578f1fca129ef4c80208b5d8c6ebe` |

#### Before every run

- `COMMUNITY_SYNC_CAMPUS_EVENTS` is not set in any Vercel environment.
- A ledger read by name gives the starting step in the table below; a ledger that holds D without C stops the run.
- `SELECT count(*) FROM public.community_events WHERE source_type = 'campus';` returns 0.
- `SELECT singleton, enabled FROM private.community_member_event_config;` and
  `SELECT singleton, enabled FROM private.community_reply_notice_config;` each
  return exactly one row with singleton true and enabled false.

#### Application steps

| Step | Operation | File | Expected NOTICE |
|---:|---|---|---|
| 1 | PRECHECK | `PRECHECK_20261127175345_community_campus_checks.sql` | none |
| 2 | APPLY | `20261127175345_community_campus_checks.sql` | none |
| 3 | VERIFY | `VERIFY_20261127175345_community_campus_checks.sql` | `community_campus_checks_verified` |
| 4 | PRECHECK | `PRECHECK_20261207155104_community_campus_manual.sql` | none |
| 5 | APPLY | `20261207155104_community_campus_manual.sql` | none |
| 6 | VERIFY | `VERIFY_20261207155104_community_campus_manual.sql` | `community_campus_manual_verified` |
| 7 | VERIFY | `VERIFY_20261125004742_community_event_sync_cap.sql` | `community_event_sync_cap_verified` |
| 8 | VERIFY | `VERIFY_20261122035253_community_member_events.sql` | `community_member_events_switch\|enabled=f` |
| 9 | VERIFY | `VERIFY_reply_notice_switch.sql` | `community_reply_notice_switch\|enabled=f` |

The Expected NOTICE column is what a psql replay prints; the hosted endpoint returns no NOTICE, so there each step is judged only by the rule at the top of this section.
The order is `20261127175345` → `20261207155104` (C, then D). VERIFY_20261127175345 runs
only at step 3, between C and D: D removes `claim_campus_event_checks`, so it
stops by design after D. After steps 8 and 9 run the two switch reads above; each
must still return one row with enabled false. A run on a database goes from its
starting step through step 9. Steps 7-9 are part of the release, not an optional
extra: a run that stops after step 3 or step 6 has not finished. Never run the two
databases at the same time. Neither switch is turned on anywhere until step 9 has
passed on both databases.

#### If a step fails

Stop at the first failure. Record the HTTP status and the first line of the error.
Do not edit the ledger, do not create, replace or drop a function by hand, and read
the ledger by name before sending any APPLY again.

| Failure | State of the database | Next |
|---|---|---|
| PRECHECK fails | Nothing of this migration applied | Stop. Fix nothing on the database; the release owner reviews the error. |
| APPLY: committed | The ledger holds the stem | Continue at the VERIFY step: step 3 for C, step 6 for D. |
| APPLY: absent | The ledger does not hold the stem after repeated reads | Stop. Only with the release owner's approval, rerun from that migration's PRECHECK. |
| APPLY: unknown | No ledger read succeeded | Send nothing until a ledger read by name succeeds. |
| VERIFY of C or D fails | The migration is applied but not as reviewed | Stop. If VERIFY_C fails, do not apply D. Follow Migration roll-forward. |
| Steps 7-9 or a switch read fail | C and D are applied | Stop. Change no switch. Revise this section and its test first. |

| Ledger holds | Start at step |
|---|---:|
| neither | 1 |
| `20261127175345_community_campus_checks` only | 3 |
| both | 6 |

A ledger that holds D without C is unknown: stop.

A change that adds these functions may merge while `CAMPUS_CALENDARS` is empty and
no client calls them. A change that makes a client call them or fills the campus
allowlist merges only after step 9 has passed on production. Until this sequence
has passed on a database, `scripts/schema-drift-probe.mjs` lists the C and D
functions as missing there; that is expected, not drift.

### Community member invisible-text release

Run this sequence once for each database, staging first, then production, after the
Community campus checks release above has passed step 9 there. One run applies E
alone.
The release owner applies the reviewed files; this
checklist does not authorize an agent to apply hosted migrations or merge a PR.
Remove only the lines listed below, apply through the ledger-aware migrations
endpoint under the full filename stem, and send each PRECHECK and VERIFY as its
own request through the Management API SQL endpoint as the database owner, the
same way as the public-content invisible-text release below, so that both pending
releases are sent alike. Each file still opens its own read-only transaction.
Before sending a PRECHECK or VERIFY, check that it contains
`SET TRANSACTION READ ONLY`, ends in `ROLLBACK;` and contains no `COMMIT;`. Through it,
a PRECHECK or VERIFY step passes only when the
response is HTTP 200 or 201 and the body is exactly the empty JSON array `[]`; any
other status, any other body or no response fails the step. An APPLY passes only
when the migrations endpoint returns HTTP 200 or 201 and a fresh ledger read then
holds its full filename stem.

This sequence was applied in full on staging (2026-12-18T01:30:27Z) and production
(03:51:24Z the same day). Do not run it again on either database: its Before every run
requires the member switch off, which no longer holds (it was turned on in both databases
on 2026-12-18), and a run started at step 1 stops at its PRECHECK by design.

#### Migration bytes

| Migration file | File SHA-256 | BEGIN line | COMMIT line | Sent SQL SHA-256 |
|---|---|---:|---:|---|
| `20261216021530_community_member_invisible.sql` | `0725e39b954ce44526f33b943f753193bb01c71a5716cc8eb59f0f9d6b34ff83` | 5 | 263 | `1151197c77f3d1d7731276115cb3b5f89b28f54e54d33ca110f6d4d5705c2be1` |

#### SQL client directives

| PRECHECK or VERIFY file | Remove line | File SHA-256 | Sent SQL SHA-256 |
|---|---:|---|---|
| `PRECHECK_20261216021530_community_member_invisible.sql` | 2 | `3d58b9d675f43bd366011b8f3364cbb36d5bde3ca5985d3460916f649b074c86` | `2c70523f94b5591fa63aee829d5a47a714aeb0bb7bfc40c0ec5357f336f7ec8b` |
| `VERIFY_20261216021530_community_member_invisible.sql` | 5 | `886ff8d4d56356abb40447c7de8fed5b4ede6363e2e8e5ada924bf7771898633` | `8719840ecb52e9e103820b4f109b2d6430090bef51247e5c5a1376d2a95e5834` |
| `VERIFY_20261207155104_community_campus_manual.sql` | 3 | `2ef9161b8348bda5484bdd48772d119ef9b1ddbe192e038712b7b1c12a3356f8` | `f8c9f71c9fc8a9f93f8f89ee1b75ebe351898d670249641b9a0c4219a736e528` |
| `VERIFY_20261125004742_community_event_sync_cap.sql` | 3 | `9100124c52d6c9524b4a28ce24a9bf7b67f0dfc460f8e5f458fc2c4729b36f5d` | `f73ce24d57fc8fa638e82ef66de6efe21e163883afa0e51bbfcc95032851d1e7` |
| `VERIFY_reply_notice_switch.sql` | 19 | `5b07b7308f7c825273af387ad15749eac8fc98947730a4bbeb0d67e5e88caa82` | `201b50abd79e145736d32e2ff3682da2d61578f1fca129ef4c80208b5d8c6ebe` |

#### Before every run

- `COMMUNITY_SYNC_CAMPUS_EVENTS` is not set in any Vercel environment.
- A ledger read by name must hold `20261127175345_community_campus_checks` and `20261207155104_community_campus_manual`; otherwise stop. A ledger read by name for `20261216021530_community_member_invisible` gives the starting step in the table below.
- `SELECT singleton, enabled FROM private.community_member_event_config;` returns exactly one row with singleton true and enabled false.
- `SELECT singleton, enabled FROM private.community_reply_notice_config;` returns exactly one row with singleton true and enabled true (the reply switch was turned on in both databases on 2026-12-12; if it is turned off again, change this line before running this section).
- `SELECT count(*) FROM public.community_events WHERE source_type = 'member';` gives a count to record; it need not be 0.

#### Application steps

| Step | Operation | File | Expected NOTICE |
|---:|---|---|---|
| 1 | PRECHECK | `PRECHECK_20261216021530_community_member_invisible.sql` | none |
| 2 | APPLY | `20261216021530_community_member_invisible.sql` | none |
| 3 | VERIFY | `VERIFY_20261216021530_community_member_invisible.sql` | `community_member_events_switch\|enabled=f` |
| 4 | VERIFY | `VERIFY_20261207155104_community_campus_manual.sql` | `community_campus_manual_verified` |
| 5 | VERIFY | `VERIFY_20261125004742_community_event_sync_cap.sql` | `community_event_sync_cap_verified` |
| 6 | VERIFY | `VERIFY_reply_notice_switch.sql` | `community_reply_notice_switch\|enabled=f` |

The Expected NOTICE column is what a psql replay prints; the hosted endpoint returns no NOTICE, so there each step is judged only by the rule at the top of this section.
The order is `20261216021530` (E). After step 6 run the two switch reads above; the
member switch must still return one row with enabled false and the reply switch one
row with enabled true. A run on a database goes from its starting step through step 6.
Steps 4-6 are part of the release, not an optional extra: a run that stops after step
3 has not finished. Never run the two databases at the same time. The member switch is
not turned on anywhere until step 6 has passed on both databases.

- After `20261216021530`, VERIFY_20261122035253:
  `community_member_events_function_body:private.community_events_member_guard():f4fcfd7002295422bf9895f220dd540f:this migration`.

#### If a step fails

Stop at the first failure. Record the HTTP status and the first line of the error.
Do not edit the ledger, do not create, replace or drop a function by hand, and read
the ledger by name before sending any APPLY again.

| Failure | State of the database | Next |
|---|---|---|
| PRECHECK fails | This run changed nothing; `community_member_invisible_precheck_already_applied` means E was applied before this run | Stop. Fix nothing on the database; the release owner reviews the error. |
| APPLY: committed | The ledger holds the stem | Continue at the VERIFY step: step 3. |
| APPLY: absent | The ledger does not hold the stem after repeated reads | Stop. Only with the release owner's approval, rerun from that migration's PRECHECK. |
| APPLY: unknown | No ledger read succeeded | Send nothing until a ledger read by name succeeds. |
| VERIFY of E fails | E is applied but not as reviewed | Stop. Follow Migration roll-forward. |
| Steps 4-6 or a switch read fail | E is applied | Stop. Change no switch. Revise this section and its test first. |

| Ledger holds | Start at step |
|---|---:|
| `20261216021530_community_member_invisible` absent | 1 |
| `20261216021530_community_member_invisible` | 3 |

Migration E adds no function, and no client calls anything new, so the change may
merge before this sequence runs; the client change only strips more text locally and
works against either server. The order is: the change merges, then this sequence runs
on staging, then on production; the member switch is considered only after step 6 has
passed on both databases. `scripts/schema-drift-probe.mjs` reads the same with or
without E (it matches names, not bodies or constraint text); only the ledger and
`VERIFY_20261216021530_community_member_invisible.sql` show whether E is applied on a
database.

### Community public-content invisible-text release

Run this sequence once for each database, staging first, then production, after the
Community member invisible-text release above has passed step 6 there. One run applies F
alone.
The release owner applies the reviewed files; this
checklist does not authorize an agent to apply hosted migrations or merge a PR.
Remove only the lines listed below, apply through the ledger-aware migrations
endpoint under the full filename stem, and send each PRECHECK and VERIFY as its
own request through the Management API SQL endpoint as the database owner, not
through a read-only role: VERIFY_20261216144317_community_public_content_invisible.sql
calls two private functions whose EXECUTE this migration revokes from PUBLIC and the
API roles and grants to no other role, so step 3 needs the owner. Each file still
opens its own read-only transaction. Before sending a PRECHECK or VERIFY, check that it contains
`SET TRANSACTION READ ONLY`, ends in `ROLLBACK;` and contains no `COMMIT;`. Through it,
a PRECHECK or VERIFY step passes only when the
response is HTTP 200 or 201 and the body is exactly the empty JSON array `[]`; any
other status, any other body or no response fails the step. An APPLY passes only
when the migrations endpoint returns HTTP 200 or 201 and a fresh ledger read then
holds its full filename stem.

This sequence was applied in full on staging (2026-12-18T01:30:34Z) and production
(03:51:33Z the same day). Do not run it again on either database: its Before every run
requires the member switch off, which no longer holds (it was turned on in both databases
on 2026-12-18), and a run started at step 1 stops at its PRECHECK by design.

#### Migration bytes

| Migration file | File SHA-256 | BEGIN line | COMMIT line | Sent SQL SHA-256 |
|---|---|---:|---:|---|
| `20261216144317_community_public_content_invisible.sql` | `7ac8b2b6e79240e47a992bb1fddb6b56d9148505d426da5e4d1b856ebb90cbec` | 5 | 410 | `fa66ad313f2d6e2454345e6217992f2f6bef9dca2a899c9232eb67eea51149cc` |

#### SQL client directives

| PRECHECK or VERIFY file | Remove line | File SHA-256 | Sent SQL SHA-256 |
|---|---:|---|---|
| `PRECHECK_20261216144317_community_public_content_invisible.sql` | 2 | `6a0fbecce96732b575193cd3ba2ff34430406dacf47659d9644019c48dfd020d` | `eb394ca16b8990254683dc8059273d71ea17ad7e3380007ddccdb2fb74401cac` |
| `VERIFY_20261216144317_community_public_content_invisible.sql` | 2 | `a900d827d82b5c1c232687316cfefafebbfef3321349b003546e452f80c76f15` | `4150a33cd82f46038bb04c3b1e03beb15611a27fd0e0b95cc25b45b0c2fd5e87` |
| `VERIFY_20261216021530_community_member_invisible.sql` | 5 | `886ff8d4d56356abb40447c7de8fed5b4ede6363e2e8e5ada924bf7771898633` | `8719840ecb52e9e103820b4f109b2d6430090bef51247e5c5a1376d2a95e5834` |
| `VERIFY_20261207155104_community_campus_manual.sql` | 3 | `2ef9161b8348bda5484bdd48772d119ef9b1ddbe192e038712b7b1c12a3356f8` | `f8c9f71c9fc8a9f93f8f89ee1b75ebe351898d670249641b9a0c4219a736e528` |
| `VERIFY_20261125004742_community_event_sync_cap.sql` | 3 | `9100124c52d6c9524b4a28ce24a9bf7b67f0dfc460f8e5f458fc2c4729b36f5d` | `f73ce24d57fc8fa638e82ef66de6efe21e163883afa0e51bbfcc95032851d1e7` |
| `VERIFY_reply_notice_switch.sql` | 19 | `5b07b7308f7c825273af387ad15749eac8fc98947730a4bbeb0d67e5e88caa82` | `201b50abd79e145736d32e2ff3682da2d61578f1fca129ef4c80208b5d8c6ebe` |

#### Before every run

- `COMMUNITY_SYNC_CAMPUS_EVENTS` is not set in any Vercel environment; otherwise stop.
- A ledger read by name must hold `20261216021530_community_member_invisible`, and the release owner must hold the written result that the Community member invisible-text release passed step 6 on this database; otherwise stop.
- `SELECT singleton, enabled FROM private.community_member_event_config;` returns exactly one row with singleton true and enabled false; otherwise stop.
- `SELECT singleton, enabled FROM private.community_reply_notice_config;` returns exactly one row with singleton true and enabled true (the reply switch was turned on in both databases on 2026-12-12; if it is turned off again, change this line and the same line of the Community member invisible-text release before running either section); otherwise stop.

#### Application steps

| Step | Operation | File | Expected NOTICE |
|---:|---|---|---|
| 1 | PRECHECK | `PRECHECK_20261216144317_community_public_content_invisible.sql` | none |
| 2 | APPLY | `20261216144317_community_public_content_invisible.sql` | none |
| 3 | VERIFY | `VERIFY_20261216144317_community_public_content_invisible.sql` | `community_public_content_invisible_verified` |
| 4 | VERIFY | `VERIFY_20261216021530_community_member_invisible.sql` | `community_member_events_switch\|enabled=f` |
| 5 | VERIFY | `VERIFY_20261207155104_community_campus_manual.sql` | `community_campus_manual_verified` |
| 6 | VERIFY | `VERIFY_20261125004742_community_event_sync_cap.sql` | `community_event_sync_cap_verified` |
| 7 | VERIFY | `VERIFY_reply_notice_switch.sql` | `community_reply_notice_switch\|enabled=t` |

In this section the Expected NOTICE column is what each file raises, with each switch notice at the state this
section requires; a fresh psql replay prints the reply switch at its default, enabled=f, and the hosted endpoint
returns no NOTICE, so there each step is judged only by the rule at the top of this section.
The order is `20261216144317` (F). After step 7 run the two switch reads above; the
member switch must still return one row with enabled false and the reply switch one
row with enabled true. A run on a database goes from its starting step through step 7.
Steps 4-7 are part of the release, not an optional extra: a run that stops after step
3 has not finished. Never run the two databases at the same time.

#### If a step fails

Stop at the first failure. Record the HTTP status and the first line of the error.
Do not edit the ledger, do not create, replace or drop a function by hand, and read
the ledger by name before sending any APPLY again.

| Failure | State of the database | Next |
|---|---|---|
| PRECHECK fails | This run changed nothing; `community_public_content_invisible_precheck_already_applied` means F was applied before this run | Stop. Fix nothing on the database; the release owner reviews the error. |
| APPLY: committed | The ledger holds the stem | Continue at the VERIFY step: step 3. |
| APPLY: absent | The ledger does not hold the stem after repeated reads | Stop. Only with the release owner's approval, rerun from that migration's PRECHECK. |
| APPLY: unknown | No ledger read succeeded | Send nothing until a ledger read by name succeeds. |
| VERIFY of F fails | F is applied but not as reviewed | Stop. Follow Migration roll-forward. |
| Steps 4-7 or a switch read fail | F is applied | Stop. Change no switch. Revise this section and its test first. |

A ledger read by name for `20261216144317_community_public_content_invisible` gives the starting step:

| Ledger holds | Start at step |
|---|---:|
| `20261216144317_community_public_content_invisible` absent | 1 |
| `20261216144317_community_public_content_invisible` | 3 |

Migration F adds two private functions that no API role can call and redefines five
existing functions in place without changing their signatures or grants; it adds no
trigger and no client calls anything new, so the change may merge before this sequence
runs, and the client change adds local visibility checks and moderates a judgment copy of
these fields; it calls no new RPC and changes no stored value, so it works against either
server. The order is: the member invisible-text change merges, then this change merges;
on each database this sequence runs only after the Community member invisible-text
release has passed step 6 there, staging first, then production. The member switch is not
turned on anywhere until this sequence has passed step 7 on both databases. Until this
sequence has passed step 2 on a database, `scripts/schema-drift-probe.mjs` lists
`private.public_content_judgment` and `private.assert_public_content_visible` as missing
there; that is expected, not drift. It does not compare the five redefined bodies, so only
the ledger and `VERIFY_20261216144317_community_public_content_invisible.sql` show whether F is
applied on a database.

### Community reply survives parent release

Run this sequence once for each database, staging first, then production, after the
Community public-content invisible-text release above has passed step 7 there. One run applies G
alone.
The release owner applies the reviewed files; this
checklist does not authorize an agent to apply hosted migrations or merge a PR.
Remove only the lines listed below, apply through the ledger-aware migrations
endpoint under the full filename stem, and send each PRECHECK and VERIFY as its
own request through the Management API SQL endpoint as the database owner, not
through a read-only role: VERIFY_20261216144317_community_public_content_invisible.sql
calls two private functions that no other role may execute, so step 4 needs the owner.
Each file still opens its own read-only transaction. Before sending a PRECHECK or VERIFY, check that it contains
`SET TRANSACTION READ ONLY`, ends in `ROLLBACK;` and contains no `COMMIT;`. Through it,
a PRECHECK or VERIFY step passes only when the
response is HTTP 200 or 201 and the body is exactly the empty JSON array `[]`; any
other status, any other body or no response fails the step. An APPLY passes only
when the migrations endpoint returns HTTP 200 or 201 and a fresh ledger read then
holds its full filename stem.

#### Migration bytes

| Migration file | File SHA-256 | BEGIN line | COMMIT line | Sent SQL SHA-256 |
|---|---|---:|---:|---|
| `20261222180810_community_reply_survives_parent.sql` | `f2ea5a2e29e7503e29bad0f3829b6c4960d5a8336dc02c1d98b46a449cf05ab2` | 5 | 40 | `70fd37b3358f46f34df6a9c478c8b35cbe56c2dbd5ed0b60877fb782b1f1efaa` |

#### SQL client directives

| PRECHECK or VERIFY file | Remove line | File SHA-256 | Sent SQL SHA-256 |
|---|---:|---|---|
| `PRECHECK_20261222180810_community_reply_survives_parent.sql` | 2 | `9455e0b17accda299c8c868ad197831caac528f62679f26aa6b50642ab18c930` | `da9768cf97855faad8f150c53e33aa6fdb2679ca58292a348778c337949dbdf8` |
| `VERIFY_20261222180810_community_reply_survives_parent.sql` | 2 | `ff47cd6404973217b5d858dee8d132db42a6df26611bd79b850967d391048b47` | `e33a1e45c4ded6e5729e7fe06dc9e43e7367669269619cdf4b8ab5aad656f5d1` |
| `VERIFY_20261216144317_community_public_content_invisible.sql` | 2 | `a900d827d82b5c1c232687316cfefafebbfef3321349b003546e452f80c76f15` | `4150a33cd82f46038bb04c3b1e03beb15611a27fd0e0b95cc25b45b0c2fd5e87` |
| `VERIFY_20261216021530_community_member_invisible.sql` | 5 | `886ff8d4d56356abb40447c7de8fed5b4ede6363e2e8e5ada924bf7771898633` | `8719840ecb52e9e103820b4f109b2d6430090bef51247e5c5a1376d2a95e5834` |
| `VERIFY_20261207155104_community_campus_manual.sql` | 3 | `2ef9161b8348bda5484bdd48772d119ef9b1ddbe192e038712b7b1c12a3356f8` | `f8c9f71c9fc8a9f93f8f89ee1b75ebe351898d670249641b9a0c4219a736e528` |
| `VERIFY_20261125004742_community_event_sync_cap.sql` | 3 | `9100124c52d6c9524b4a28ce24a9bf7b67f0dfc460f8e5f458fc2c4729b36f5d` | `f73ce24d57fc8fa638e82ef66de6efe21e163883afa0e51bbfcc95032851d1e7` |
| `VERIFY_reply_notice_switch.sql` | 19 | `5b07b7308f7c825273af387ad15749eac8fc98947730a4bbeb0d67e5e88caa82` | `201b50abd79e145736d32e2ff3682da2d61578f1fca129ef4c80208b5d8c6ebe` |

#### Before every run

- `COMMUNITY_SYNC_CAMPUS_EVENTS` is not set in any Vercel environment; otherwise stop.
- A ledger read by name must hold `20261216144317_community_public_content_invisible`, and the release owner must hold the written result that the Community public-content invisible-text release passed step 7 on this database; otherwise stop.
- `SELECT singleton, enabled FROM private.community_member_event_config;` returns exactly one row with singleton true and enabled true (the member switch was turned on in both databases on 2026-12-18; if it is turned off again, change this line before running this section); otherwise stop.
- `SELECT singleton, enabled FROM private.community_reply_notice_config;` returns exactly one row with singleton true and enabled true (the reply switch was turned on in both databases on 2026-12-12; if it is turned off again, change this line before running this section); otherwise stop.

#### Application steps

| Step | Operation | File | Expected NOTICE |
|---:|---|---|---|
| 1 | PRECHECK | `PRECHECK_20261222180810_community_reply_survives_parent.sql` | none |
| 2 | APPLY | `20261222180810_community_reply_survives_parent.sql` | none |
| 3 | VERIFY | `VERIFY_20261222180810_community_reply_survives_parent.sql` | `community_reply_survives_parent_verified` |
| 4 | VERIFY | `VERIFY_20261216144317_community_public_content_invisible.sql` | `community_public_content_invisible_verified` |
| 5 | VERIFY | `VERIFY_20261216021530_community_member_invisible.sql` | `community_member_events_switch\|enabled=t` |
| 6 | VERIFY | `VERIFY_20261207155104_community_campus_manual.sql` | `community_campus_manual_verified` |
| 7 | VERIFY | `VERIFY_20261125004742_community_event_sync_cap.sql` | `community_event_sync_cap_verified` |
| 8 | VERIFY | `VERIFY_reply_notice_switch.sql` | `community_reply_notice_switch\|enabled=t` |

In this section the Expected NOTICE column is what each file raises, with each switch notice at the state this
section requires; a fresh psql replay prints both switches at their default, enabled=f, and the hosted endpoint
returns no NOTICE, so there each step is judged only by the rule at the top of this section.
The order is `20261222180810` (G). After step 8 run the two switch reads above; each must
still return one row with enabled true. A run on a database goes from its starting step
through step 8. Steps 4-8 are part of the release, not an optional extra: a run that stops
after step 3 has not finished. Never run the two databases at the same time.
Step 2 takes an ACCESS EXCLUSIVE lock on `public.post_comments` while it checks the stored
rows against the new key. Every read and write of replies waits while step 2 waits for that
lock (at most 5 seconds) and while it holds it (at most the 60 seconds of the migration's
`statement_timeout`). If it does not get the lock, or the check runs out of time, the
database is unchanged and the step shows as `APPLY: absent` below.

#### If a step fails

Stop at the first failure. Record the HTTP status and the first line of the error.
Do not edit the ledger, do not add, replace or drop a constraint by hand, and read
the ledger by name before sending any APPLY again.

| Failure | State of the database | Next |
|---|---|---|
| PRECHECK fails | This run changed nothing; `community_reply_survives_parent_precheck_already_applied` means G was applied before this run | Stop. Fix nothing on the database; the release owner reviews the error. |
| APPLY: committed | The ledger holds the stem | Continue at the VERIFY step: step 3. |
| APPLY: absent | The ledger does not hold the stem after repeated reads | Stop. Only with the release owner's approval, rerun from that migration's PRECHECK. |
| APPLY: unknown | No ledger read succeeded | Send nothing until a ledger read by name succeeds. |
| VERIFY of G fails | G is applied but not as reviewed | Stop. Follow Migration roll-forward. |
| Steps 4-8 or a switch read fail | G is applied | Stop. Change no switch. Revise this section and its test first. |

A ledger read by name for `20261222180810_community_reply_survives_parent` gives the starting step:

| Ledger holds | Start at step |
|---|---:|
| `20261222180810_community_reply_survives_parent` absent | 1 |
| `20261222180810_community_reply_survives_parent` | 3 |

Migration G changes the delete action of one foreign key,
`post_comments_parent_comment_id_fkey`, from CASCADE to SET NULL: removing a reply no
longer removes the replies under it; they stay in the topic as top-level replies. It adds
or changes no function, trigger, policy, column, index or grant, and no client calls
anything new, so the change may merge before this sequence runs. Removing a topic still
removes all its replies. Deleting an account still removes every reply that account wrote;
replies other people wrote under them now stay. The order is: the change merges, then this
sequence runs on staging, then on production. Until this sequence has passed step 2 on a
database, removing a reply there still removes the replies under it.
`scripts/schema-drift-probe.mjs` reads the same with or without G (it matches the key by
name, not by its action); only the ledger and
`VERIFY_20261222180810_community_reply_survives_parent.sql` show whether G is applied on a
database.

### Listing sold-without-buyer release

Run this sequence once for each database, staging first, then production, after the
Community reply survives parent release above has passed step 8 there. One run applies H
alone.
The release owner applies the reviewed files; this
checklist does not authorize an agent to apply hosted migrations or merge a PR.
Remove only the lines listed below, apply through the ledger-aware migrations
endpoint under the full filename stem, and send each PRECHECK and VERIFY as its
own request through the Management API SQL endpoint as the database owner, not
through a read-only role: VERIFY_20261222182610_listing_sold_without_buyer.sql
calls the function this migration adds, whose EXECUTE it grants to `authenticated` and to
no other role, so step 3 needs the owner. Each file still
opens its own read-only transaction. Before sending a PRECHECK or VERIFY, check that it contains
`SET TRANSACTION READ ONLY`, ends in `ROLLBACK;` and contains no `COMMIT;`. Through it,
a PRECHECK or VERIFY step passes only when the
response is HTTP 200 or 201 and the body is exactly the empty JSON array `[]`; any
other status, any other body or no response fails the step. An APPLY passes only
when the migrations endpoint returns HTTP 200 or 201 and a fresh ledger read then
holds its full filename stem.

#### Migration bytes

| Migration file | File SHA-256 | BEGIN line | COMMIT line | Sent SQL SHA-256 |
|---|---|---:|---:|---|
| `20261222182610_listing_sold_without_buyer.sql` | `bf247cf2e051a61bda7572f7b2ddfa6be6de1eb0118e83f1fb3ac7f1f0d7a547` | 5 | 229 | `31cb8f2943fef52ba66b0953b2629e865a134c438809c9738c4b5949f135c5b0` |

#### SQL client directives

| PRECHECK or VERIFY file | Remove line | File SHA-256 | Sent SQL SHA-256 |
|---|---:|---|---|
| `PRECHECK_20261222182610_listing_sold_without_buyer.sql` | 2 | `ae4a27ef8f8e9beab57e415b388f769c7d029cf448d891583681eef14555b6ce` | `78f4ef7ecd433d5c2408ab4c8adb3aa9389cb80482e96b87fab95b8e185d125e` |
| `VERIFY_20261222182610_listing_sold_without_buyer.sql` | 2 | `c2cd3f6a95749ff84681645dd36a25c45fe29d238bcccb66980e96b84d849e7d` | `194524e7221d907a1d7acb1e78e0755f2b8af01918a0f82b078ff370a1ac86e1` |
| `VERIFY_20261222180810_community_reply_survives_parent.sql` | 2 | `ff47cd6404973217b5d858dee8d132db42a6df26611bd79b850967d391048b47` | `e33a1e45c4ded6e5729e7fe06dc9e43e7367669269619cdf4b8ab5aad656f5d1` |
| `VERIFY_20261216144317_community_public_content_invisible.sql` | 2 | `a900d827d82b5c1c232687316cfefafebbfef3321349b003546e452f80c76f15` | `4150a33cd82f46038bb04c3b1e03beb15611a27fd0e0b95cc25b45b0c2fd5e87` |
| `VERIFY_20261216021530_community_member_invisible.sql` | 5 | `886ff8d4d56356abb40447c7de8fed5b4ede6363e2e8e5ada924bf7771898633` | `8719840ecb52e9e103820b4f109b2d6430090bef51247e5c5a1376d2a95e5834` |
| `VERIFY_20261207155104_community_campus_manual.sql` | 3 | `2ef9161b8348bda5484bdd48772d119ef9b1ddbe192e038712b7b1c12a3356f8` | `f8c9f71c9fc8a9f93f8f89ee1b75ebe351898d670249641b9a0c4219a736e528` |
| `VERIFY_20261125004742_community_event_sync_cap.sql` | 3 | `9100124c52d6c9524b4a28ce24a9bf7b67f0dfc460f8e5f458fc2c4729b36f5d` | `f73ce24d57fc8fa638e82ef66de6efe21e163883afa0e51bbfcc95032851d1e7` |
| `VERIFY_reply_notice_switch.sql` | 19 | `5b07b7308f7c825273af387ad15749eac8fc98947730a4bbeb0d67e5e88caa82` | `201b50abd79e145736d32e2ff3682da2d61578f1fca129ef4c80208b5d8c6ebe` |

#### Before every run

- `COMMUNITY_SYNC_CAMPUS_EVENTS` is not set in any Vercel environment; otherwise stop.
- A ledger read by name must hold `20261216144317_community_public_content_invisible` and `20261222180810_community_reply_survives_parent`; otherwise stop.
- `SELECT singleton, enabled FROM private.community_member_event_config;` returns exactly one row with singleton true and enabled true (the member switch was turned on in both databases on 2026-12-18; if it is turned off again, change this line and step 6 before running this section); otherwise stop.
- `SELECT singleton, enabled FROM private.community_reply_notice_config;` returns exactly one row with singleton true and enabled true (the reply switch was turned on in both databases on 2026-12-12; if it is turned off again, change this line and step 9 before running this section); otherwise stop.

#### Application steps

| Step | Operation | File | Expected NOTICE |
|---:|---|---|---|
| 1 | PRECHECK | `PRECHECK_20261222182610_listing_sold_without_buyer.sql` | none |
| 2 | APPLY | `20261222182610_listing_sold_without_buyer.sql` | none |
| 3 | VERIFY | `VERIFY_20261222182610_listing_sold_without_buyer.sql` | `listing_sold_without_buyer_verified` |
| 4 | VERIFY | `VERIFY_20261222180810_community_reply_survives_parent.sql` | `community_reply_survives_parent_verified` |
| 5 | VERIFY | `VERIFY_20261216144317_community_public_content_invisible.sql` | `community_public_content_invisible_verified` |
| 6 | VERIFY | `VERIFY_20261216021530_community_member_invisible.sql` | `community_member_events_switch\|enabled=t` |
| 7 | VERIFY | `VERIFY_20261207155104_community_campus_manual.sql` | `community_campus_manual_verified` |
| 8 | VERIFY | `VERIFY_20261125004742_community_event_sync_cap.sql` | `community_event_sync_cap_verified` |
| 9 | VERIFY | `VERIFY_reply_notice_switch.sql` | `community_reply_notice_switch\|enabled=t` |

In this section the Expected NOTICE column is what each file raises, with each switch notice at the state this
section requires; a fresh psql replay prints both switches at their default, enabled=f, and the hosted endpoint
returns no NOTICE, so there each step is judged only by the rule at the top of this section.
The order is `20261222182610` (H). After step 9 run the two switch reads above; each
must still return one row with enabled true. A run on a database goes from its starting
step through step 9. Steps 4-9 are part of the release, not an optional extra: a run that
stops after step 3 has not finished. Never run the two databases at the same time.
Step 2 creates two foreign keys, so it locks `public.items` and `public.profiles` against
writes until it commits. It waits at most 5 seconds for each lock; if it does not get one,
the database is unchanged and the step shows as `APPLY: absent` below.

#### If a step fails

Stop at the first failure. Record the HTTP status and the first line of the error.
Do not edit the ledger, do not create, replace or drop a function or a table by hand, and read
the ledger by name before sending any APPLY again.

| Failure | State of the database | Next |
|---|---|---|
| PRECHECK fails | This run changed nothing; `listing_sold_without_buyer_precheck_already_applied` means H was applied before this run | Stop. Fix nothing on the database; the release owner reviews the error. |
| APPLY: committed | The ledger holds the stem | Continue at the VERIFY step: step 3. |
| APPLY: absent | The ledger does not hold the stem after repeated reads | Stop. Only with the release owner's approval, rerun from that migration's PRECHECK. |
| APPLY: unknown | No ledger read succeeded | Send nothing until a ledger read by name succeeds. |
| VERIFY of H fails | H is applied but not as reviewed | Stop. Follow Migration roll-forward. |
| Steps 4-9 or a switch read fail | H is applied | Stop. Change no switch. Revise this section and its test first. |

A ledger read by name for `20261222182610_listing_sold_without_buyer` gives the starting step:

| Ledger holds | Start at step |
|---|---:|
| `20261222182610_listing_sold_without_buyer` absent | 1 |
| `20261222182610_listing_sold_without_buyer` | 3 |

Migration H adds one private table that no API role can read or write, its index, and one
function, `public.mark_item_sold_without_buyer(uuid, uuid)`, that only `authenticated` can
execute; it redefines `public.guard_item_sale_attribution()` in place without changing its
signature, owner or grants, adds and drops no trigger and writes no row. The client calls the
new function, so this change merges only after this sequence has passed step 9 on staging
and on production: while staging lacks the function, main's CI step `Verify staging has the
RPCs this client calls` fails, and that holds back every H5 release. The order is: this
sequence runs on staging, then on production, then the change merges, then a supervised H5
release carries the client. A client that reaches a database without H is answered PGRST202
and shows the earlier accept-an-offer-first dialog, so the running app works against either
server. A listing sold through the new function has a row in `private.item_direct_sales` and
none in `private.item_deals`: neither side can rate it and no buyer notification is written,
while the accounts that saved the listing are notified as for any sale. Until this sequence
has passed step 2 on a database, `scripts/schema-drift-probe.mjs` lists
`private.item_direct_sales` and `public.mark_item_sold_without_buyer` as missing there; that
is expected, not drift. It lists the index `item_direct_sales_owner_id_idx` before this
sequence and after it, as it does the indexes earlier migrations create on private tables:
an index name carries no schema, so the probe looks for it in `public`. It does not compare
the redefined body, so only the ledger and
`VERIFY_20261222182610_listing_sold_without_buyer.sql` show whether H is applied on a database.

### Moderation Latin word-start release

Run this sequence once for each database, staging first, then production, after the
Listing sold-without-buyer release above has passed step 9 there. One run applies I
alone.
The release owner applies the reviewed files; this
checklist does not authorize an agent to apply hosted migrations or merge a PR.
Remove only the lines listed below, apply through the ledger-aware migrations
endpoint under the full filename stem, and send each PRECHECK and VERIFY as its
own request through the Management API SQL endpoint as the database owner, not
through a read-only role: VERIFY_20261223014705_moderation_latin_word_start.sql
calls `public.content_moderation_fold_han(text)`, which no other role may execute, so
step 3 needs the owner. Each file still
opens its own read-only transaction. Before sending a PRECHECK or VERIFY, check that it contains
`SET TRANSACTION READ ONLY`, ends in `ROLLBACK;` and contains no `COMMIT;`. Through it,
a PRECHECK or VERIFY step passes only when the
response is HTTP 200 or 201 and the body is exactly the empty JSON array `[]`; any
other status, any other body or no response fails the step. An APPLY passes only
when the migrations endpoint returns HTTP 200 or 201 and a fresh ledger read then
holds its full filename stem.

#### Migration bytes

| Migration file | File SHA-256 | BEGIN line | COMMIT line | Sent SQL SHA-256 |
|---|---|---:|---:|---|
| `20261223014705_moderation_latin_word_start.sql` | `83171d4a1e435df048c462ff5e9d702638a2585764aca70873e6fcacb3065ce9` | 14 | 133 | `395c70dc2a4618c257079ddc330f3b9d1b64c52d3173b2cedef9c12cfb4112dd` |

#### SQL client directives

| PRECHECK or VERIFY file | Remove line | File SHA-256 | Sent SQL SHA-256 |
|---|---:|---|---|
| `PRECHECK_20261223014705_moderation_latin_word_start.sql` | 2 | `2499e23d6e611722c4e92da9beaa1fff367446a39282f6daf71a8dede10ded7d` | `18a06e067e75e59c6e245a97560eba05bdfa0ce94d6290477a621482a6b35012` |
| `VERIFY_20261223014705_moderation_latin_word_start.sql` | 2 | `c7b5fdd7aed39023edf24c6c52215e0b36b20886dbb71ee0835a8eeca1ffbf5a` | `53187b830d84d58c319b4d6b82cf8bcca8ba57776da3b1757054cf33c105f585` |
| `VERIFY_20261222182610_listing_sold_without_buyer.sql` | 2 | `c2cd3f6a95749ff84681645dd36a25c45fe29d238bcccb66980e96b84d849e7d` | `194524e7221d907a1d7acb1e78e0755f2b8af01918a0f82b078ff370a1ac86e1` |
| `VERIFY_20261222180810_community_reply_survives_parent.sql` | 2 | `ff47cd6404973217b5d858dee8d132db42a6df26611bd79b850967d391048b47` | `e33a1e45c4ded6e5729e7fe06dc9e43e7367669269619cdf4b8ab5aad656f5d1` |
| `VERIFY_20261216144317_community_public_content_invisible.sql` | 2 | `a900d827d82b5c1c232687316cfefafebbfef3321349b003546e452f80c76f15` | `4150a33cd82f46038bb04c3b1e03beb15611a27fd0e0b95cc25b45b0c2fd5e87` |
| `VERIFY_20261216021530_community_member_invisible.sql` | 5 | `886ff8d4d56356abb40447c7de8fed5b4ede6363e2e8e5ada924bf7771898633` | `8719840ecb52e9e103820b4f109b2d6430090bef51247e5c5a1376d2a95e5834` |
| `VERIFY_20261207155104_community_campus_manual.sql` | 3 | `2ef9161b8348bda5484bdd48772d119ef9b1ddbe192e038712b7b1c12a3356f8` | `f8c9f71c9fc8a9f93f8f89ee1b75ebe351898d670249641b9a0c4219a736e528` |
| `VERIFY_20261125004742_community_event_sync_cap.sql` | 3 | `9100124c52d6c9524b4a28ce24a9bf7b67f0dfc460f8e5f458fc2c4729b36f5d` | `f73ce24d57fc8fa638e82ef66de6efe21e163883afa0e51bbfcc95032851d1e7` |
| `VERIFY_reply_notice_switch.sql` | 19 | `5b07b7308f7c825273af387ad15749eac8fc98947730a4bbeb0d67e5e88caa82` | `201b50abd79e145736d32e2ff3682da2d61578f1fca129ef4c80208b5d8c6ebe` |

#### Before every run

- `COMMUNITY_SYNC_CAMPUS_EVENTS` is not set in any Vercel environment; otherwise stop.
- A ledger read by name must hold `20261222182610_listing_sold_without_buyer`, and the release owner must hold the written result that the Listing sold-without-buyer release passed step 9 on this database; otherwise stop.
- `SELECT singleton, enabled FROM private.community_member_event_config;` returns exactly one row with singleton true and enabled true (the member switch was turned on in both databases on 2026-12-18; if it is turned off again, change this line and step 7 before running this section); otherwise stop.
- `SELECT singleton, enabled FROM private.community_reply_notice_config;` returns exactly one row with singleton true and enabled true (the reply switch was turned on in both databases on 2026-12-12; if it is turned off again, change this line and step 10 before running this section); otherwise stop.

#### Application steps

| Step | Operation | File | Expected NOTICE |
|---:|---|---|---|
| 1 | PRECHECK | `PRECHECK_20261223014705_moderation_latin_word_start.sql` | none |
| 2 | APPLY | `20261223014705_moderation_latin_word_start.sql` | none |
| 3 | VERIFY | `VERIFY_20261223014705_moderation_latin_word_start.sql` | `moderation_latin_word_start_verified` |
| 4 | VERIFY | `VERIFY_20261222182610_listing_sold_without_buyer.sql` | `listing_sold_without_buyer_verified` |
| 5 | VERIFY | `VERIFY_20261222180810_community_reply_survives_parent.sql` | `community_reply_survives_parent_verified` |
| 6 | VERIFY | `VERIFY_20261216144317_community_public_content_invisible.sql` | `community_public_content_invisible_verified` |
| 7 | VERIFY | `VERIFY_20261216021530_community_member_invisible.sql` | `community_member_events_switch\|enabled=t` |
| 8 | VERIFY | `VERIFY_20261207155104_community_campus_manual.sql` | `community_campus_manual_verified` |
| 9 | VERIFY | `VERIFY_20261125004742_community_event_sync_cap.sql` | `community_event_sync_cap_verified` |
| 10 | VERIFY | `VERIFY_reply_notice_switch.sql` | `community_reply_notice_switch\|enabled=t` |

In this section the Expected NOTICE column is what each file raises, with each switch notice at the state this
section requires; a fresh psql replay prints both switches at their default, enabled=f, and the hosted endpoint
returns no NOTICE, so there each step is judged only by the rule at the top of this section.
The order is `20261223014705` (I). After step 10 run the two switch reads above; each
must still return one row with enabled true. A run on a database goes from its starting
step through step 10. Steps 4-10 are part of the release, not an optional extra: a run that
stops after step 3 has not finished. Never run the two databases at the same time.
Step 2 adds a stored generated column, which rewrites `public.moderation_keywords` under an
ACCESS EXCLUSIVE lock. Every write the keyword filter judges waits while step 2 waits for
that lock (at most 5 seconds) and while it holds it (the table is small; at most the 60
seconds of the migration's `statement_timeout`). If it does not get the lock, the database
is unchanged and the step shows as `APPLY: absent` below.

#### If a step fails

Stop at the first failure. Record the HTTP status and the first line of the error.
Do not edit the ledger, do not create, replace or drop a function or a column by hand, and read
the ledger by name before sending any APPLY again.

| Failure | State of the database | Next |
|---|---|---|
| PRECHECK fails | This run changed nothing; `moderation_latin_word_start_precheck_already_applied` means I was applied before this run | Stop. Fix nothing on the database; the release owner reviews the error. |
| APPLY: committed | The ledger holds the stem | Continue at the VERIFY step: step 3. |
| APPLY: absent | The ledger does not hold the stem after repeated reads | Stop. Only with the release owner's approval, rerun from that migration's PRECHECK. |
| APPLY: unknown | No ledger read succeeded | Send nothing until a ledger read by name succeeds. |
| VERIFY of I fails | I is applied but not as reviewed | Stop. Follow Migration roll-forward. |
| Steps 4-10 or a switch read fail | I is applied | Stop. Change no switch. Revise this section and its test first. |

A ledger read by name for `20261223014705_moderation_latin_word_start` gives the starting step:

| Ledger holds | Start at step |
|---|---:|
| `20261223014705_moderation_latin_word_start` absent | 1 |
| `20261223014705_moderation_latin_word_start` | 3 |

Migration I adds one generated column, `latin_confirm_pattern`, to
`public.moderation_keywords` and redefines `public.content_moderation_check(text)` in place
without changing its signature, attributes, owner or grants. It adds, removes, switches off
and edits no keyword row, adds and drops no trigger, and no client calls anything new, so the
change may merge before this sequence runs. Steps 1 and 3 read no `active` flag: a keyword an
operator has switched off does not fail them and stays switched off. After step 2 a keyword
of five or more Latin letters and digits is refused only where it starts the text or follows
a character that is not a Latin letter or a digit, so two ordinary words no longer close up
into one ("Please come by", "The hero in this movie", "For example"); until then such
sentences are still refused on that database. Chinese keywords, keywords of one to four
characters and the intent rules read as before. The order on each database is: the Listing
sold-without-buyer release (H), then this sequence (I), then the release of the migration
that follows I (J), which starts only after this sequence has passed step 10 there; staging
first, then production. `REGRESSION_20261223014705_moderation_latin_word_start.sql` is not a step
of this sequence; it is read-only as well and judges the filter on fixed sentences and on
every active long keyword. `scripts/schema-drift-probe.mjs` reads the same with or without I
(it compares no column and no function body), so only the ledger and
`VERIFY_20261223014705_moderation_latin_word_start.sql` show whether I is applied on a database.

### Block boundary allows closing release

Run this sequence once for each database, staging first, then production, after the
Moderation Latin word-start release above has passed step 10 there. One run applies J
alone. Migration I (`20261223014705_moderation_latin_word_start`) is released before J, and migration H
(`20261222182610_listing_sold_without_buyer`) before both: on each database the order is H, then I, then
this sequence.
The release owner applies the reviewed files; this
checklist does not authorize an agent to apply hosted migrations or merge a PR.
Remove only the lines listed below, apply through the ledger-aware migrations
endpoint under the full filename stem, and send each PRECHECK and VERIFY as its
own request through the Management API SQL endpoint as the database owner, not
through a read-only role: steps 5 and 7 call functions that no read-only role may
execute, so they need the owner. Each file still
opens its own read-only transaction. Before sending a PRECHECK or VERIFY, check that it contains
`SET TRANSACTION READ ONLY`, ends in `ROLLBACK;` and contains no `COMMIT;`. Through it,
a PRECHECK or VERIFY step passes only when the
response is HTTP 200 or 201 and the body is exactly the empty JSON array `[]`; any
other status, any other body or no response fails the step. An APPLY passes only
when the migrations endpoint returns HTTP 200 or 201 and a fresh ledger read then
holds its full filename stem.

#### Migration bytes

| Migration file | File SHA-256 | BEGIN line | COMMIT line | Sent SQL SHA-256 |
|---|---|---:|---:|---|
| `20261223014707_block_boundary_allows_closing.sql` | `86d167fe477009f09c0bbf01b62c699811c5b52e80b64f53ddbba379c3fef824` | 5 | 179 | `5b282745bef00bad421a382a450e7aceeb64250b3114abe8c24f44e4a5657ce6` |

#### SQL client directives

| PRECHECK or VERIFY file | Remove line | File SHA-256 | Sent SQL SHA-256 |
|---|---:|---|---|
| `PRECHECK_20261223014707_block_boundary_allows_closing.sql` | 2 | `4977627cdcf37467b551c4f64df8b00b811c9c84750d01693b06a513e0d90f1e` | `2b823d6a3efc5856e364ed2c247bfef2f66ddb74f4eb05a31ca49752f05051e5` |
| `VERIFY_20261223014707_block_boundary_allows_closing.sql` | 2 | `b0c980fa1e439c6ccb04d090264e55ec45dd06efc193e369f23025446d33cab3` | `9c46d0517f4fc7763b0be3c54c09c2b006b6522441e84b48cc9b68a59806aba5` |
| `VERIFY_20261223014705_moderation_latin_word_start.sql` | 2 | `c7b5fdd7aed39023edf24c6c52215e0b36b20886dbb71ee0835a8eeca1ffbf5a` | `53187b830d84d58c319b4d6b82cf8bcca8ba57776da3b1757054cf33c105f585` |
| `VERIFY_20261222182610_listing_sold_without_buyer.sql` | 2 | `c2cd3f6a95749ff84681645dd36a25c45fe29d238bcccb66980e96b84d849e7d` | `194524e7221d907a1d7acb1e78e0755f2b8af01918a0f82b078ff370a1ac86e1` |
| `VERIFY_20261222180810_community_reply_survives_parent.sql` | 2 | `ff47cd6404973217b5d858dee8d132db42a6df26611bd79b850967d391048b47` | `e33a1e45c4ded6e5729e7fe06dc9e43e7367669269619cdf4b8ab5aad656f5d1` |
| `VERIFY_20261216144317_community_public_content_invisible.sql` | 2 | `a900d827d82b5c1c232687316cfefafebbfef3321349b003546e452f80c76f15` | `4150a33cd82f46038bb04c3b1e03beb15611a27fd0e0b95cc25b45b0c2fd5e87` |
| `VERIFY_20261216021530_community_member_invisible.sql` | 5 | `886ff8d4d56356abb40447c7de8fed5b4ede6363e2e8e5ada924bf7771898633` | `8719840ecb52e9e103820b4f109b2d6430090bef51247e5c5a1376d2a95e5834` |
| `VERIFY_20261207155104_community_campus_manual.sql` | 3 | `2ef9161b8348bda5484bdd48772d119ef9b1ddbe192e038712b7b1c12a3356f8` | `f8c9f71c9fc8a9f93f8f89ee1b75ebe351898d670249641b9a0c4219a736e528` |
| `VERIFY_20261125004742_community_event_sync_cap.sql` | 3 | `9100124c52d6c9524b4a28ce24a9bf7b67f0dfc460f8e5f458fc2c4729b36f5d` | `f73ce24d57fc8fa638e82ef66de6efe21e163883afa0e51bbfcc95032851d1e7` |
| `VERIFY_reply_notice_switch.sql` | 19 | `5b07b7308f7c825273af387ad15749eac8fc98947730a4bbeb0d67e5e88caa82` | `201b50abd79e145736d32e2ff3682da2d61578f1fca129ef4c80208b5d8c6ebe` |

#### Before every run

- `COMMUNITY_SYNC_CAMPUS_EVENTS` is not set in any Vercel environment; otherwise stop.
- A ledger read by name must hold `20261216144317_community_public_content_invisible`, `20261222180810_community_reply_survives_parent`, `20261222182610_listing_sold_without_buyer` and `20261223014705_moderation_latin_word_start`; otherwise stop.
- `SELECT singleton, enabled FROM private.community_member_event_config;` returns exactly one row with singleton true and enabled true (the member switch was turned on in both databases on 2026-12-18; if it is turned off again, change this line and step 8 before running this section); otherwise stop.
- `SELECT singleton, enabled FROM private.community_reply_notice_config;` returns exactly one row with singleton true and enabled true (the reply switch was turned on in both databases on 2026-12-12; if it is turned off again, change this line and step 11 before running this section); otherwise stop.

#### Application steps

| Step | Operation | File | Expected NOTICE |
|---:|---|---|---|
| 1 | PRECHECK | `PRECHECK_20261223014707_block_boundary_allows_closing.sql` | none |
| 2 | APPLY | `20261223014707_block_boundary_allows_closing.sql` | none |
| 3 | VERIFY | `VERIFY_20261223014707_block_boundary_allows_closing.sql` | `block_boundary_allows_closing_verified` |
| 4 | VERIFY | `VERIFY_20261223014705_moderation_latin_word_start.sql` | `moderation_latin_word_start_verified` |
| 5 | VERIFY | `VERIFY_20261222182610_listing_sold_without_buyer.sql` | `listing_sold_without_buyer_verified` |
| 6 | VERIFY | `VERIFY_20261222180810_community_reply_survives_parent.sql` | `community_reply_survives_parent_verified` |
| 7 | VERIFY | `VERIFY_20261216144317_community_public_content_invisible.sql` | `community_public_content_invisible_verified` |
| 8 | VERIFY | `VERIFY_20261216021530_community_member_invisible.sql` | `community_member_events_switch\|enabled=t` |
| 9 | VERIFY | `VERIFY_20261207155104_community_campus_manual.sql` | `community_campus_manual_verified` |
| 10 | VERIFY | `VERIFY_20261125004742_community_event_sync_cap.sql` | `community_event_sync_cap_verified` |
| 11 | VERIFY | `VERIFY_reply_notice_switch.sql` | `community_reply_notice_switch\|enabled=t` |

In this section the Expected NOTICE column is what each file raises, with each switch notice at the state this
section requires; a fresh psql replay prints both switches at their default, enabled=f, and the hosted endpoint
returns no NOTICE, so there each step is judged only by the rule at the top of this section.
The order is `20261223014707` (J). After step 11 run the two switch reads above; each
must still return one row with enabled true. A run on a database goes from its starting
step through step 11. Steps 4-11 are part of the release, not an optional extra: a run that
stops after step 3 has not finished. Never run the two databases at the same time.
Step 2 replaces one function body and locks no table; reads and writes of conversations,
messages, offers and meetups go on while it runs.

From step 2 on, `VERIFY_20261223014707_block_boundary_allows_closing.sql` is the file that checks
`public.enforce_chat_block_boundary()`. `VERIFY_20261114015420_restricted_account_writes.sql` pins the
body J replaced, so it stops there by design and is not a step of this or any later release.
This is the exact first error from deliberately running it, an expected diagnostic result, not a
release success gate:

- After `20261223014707`, VERIFY_20261114015420:
  `restricted_account_writes_function_body:public.enforce_chat_block_boundary():bf02004e65ba5a25a37fec7d0db4e6e1`.

#### If a step fails

Stop at the first failure. Record the HTTP status and the first line of the error.
Do not edit the ledger, do not create, replace or drop a function or a trigger by hand, and read
the ledger by name before sending any APPLY again.

| Failure | State of the database | Next |
|---|---|---|
| PRECHECK fails | This run changed nothing; `block_boundary_allows_closing_precheck_already_applied` means J was applied before this run, and `block_boundary_allows_closing_precheck_missing_h` means H was not | Stop. Fix nothing on the database; the release owner reviews the error. |
| APPLY: committed | The ledger holds the stem | Continue at the VERIFY step: step 3. |
| APPLY: absent | The ledger does not hold the stem after repeated reads | Stop. Only with the release owner's approval, rerun from that migration's PRECHECK. |
| APPLY: unknown | No ledger read succeeded | Send nothing until a ledger read by name succeeds. |
| VERIFY of J fails | J is applied but not as reviewed | Stop. Follow Migration roll-forward. |
| Steps 4-11 or a switch read fail | J is applied | Stop. Change no switch. Revise this section and its test first. |

A ledger read by name for `20261223014707_block_boundary_allows_closing` gives the starting step:

| Ledger holds | Start at step |
|---|---:|
| `20261223014707_block_boundary_allows_closing` absent | 1 |
| `20261223014707_block_boundary_allows_closing` | 3 |

Migration J redefines `public.enforce_chat_block_boundary()` in place without changing its
signature, owner, attributes or grants; it adds, drops and changes no trigger, writes no row, and
no client calls anything new, so the change may merge before this sequence runs. The order is:
the change merges, then this sequence runs on staging, then on production. Until this sequence
has passed step 2 on a database, a seller there cannot delete a listing once either side of a
conversation about it has blocked the other, and cannot mark a listing sold while an offer from
such a conversation is pending on it: both are answered `conversation_unavailable`. After it both
work. The delete clears `item_id` on the conversation, its offers and its meetups and leaves them
otherwise as they were, archives included; the sale cancels the pending offers, and a cancelled
offer takes its conversation out of both members' archives, as it does when nobody is blocked.
Whatever starts or continues a dealing between the two stays refused while the block exists:
messages, new offers, answers to offers, meetups and new conversations. The two writes pass by
their shape, before the function looks up who the caller is; no client role holds UPDATE on
`item_id` of conversations, offers or meetups or on `status` of offers, so they are reached only
through the delete action of a listing and through `mark_item_sold` and
`mark_item_sold_without_buyer`, which act only for the listing's owner.
`scripts/schema-drift-probe.mjs` reads the same with or without J
(it matches names, not bodies); only the ledger and
`VERIFY_20261223014707_block_boundary_allows_closing.sql` show whether J is applied on a database.

### Write retries and meetup follow-ups release

Run this sequence once for each database, staging first, then production, after the
Block boundary allows closing release above has passed step 11 there. One run applies K
alone. Migration J (`20261223014707_block_boundary_allows_closing`) is released before K, migration I
(`20261223014705_moderation_latin_word_start`) before J, and migration H
(`20261222182610_listing_sold_without_buyer`) before all three: on each database the order is H, then I,
then J, then this sequence.
The release owner applies the reviewed files; this
checklist does not authorize an agent to apply hosted migrations or merge a PR.
Remove only the lines listed below, apply through the ledger-aware migrations
endpoint under the full filename stem, and send each PRECHECK and VERIFY as its
own request through the Management API SQL endpoint as the database owner, not
through a read-only role: steps 6 and 8 call functions that no read-only role may
execute, so they need the owner. Each file still
opens its own read-only transaction. Before sending a PRECHECK or VERIFY, check that it contains
`SET TRANSACTION READ ONLY`, ends in `ROLLBACK;` and contains no `COMMIT;`. Through it,
a PRECHECK or VERIFY step passes only when the
response is HTTP 200 or 201 and the body is exactly the empty JSON array `[]`; any
other status, any other body or no response fails the step. An APPLY passes only
when the migrations endpoint returns HTTP 200 or 201 and a fresh ledger read then
holds its full filename stem.

#### Migration bytes

| Migration file | File SHA-256 | BEGIN line | COMMIT line | Sent SQL SHA-256 |
|---|---|---:|---:|---|
| `20261223073549_write_retries_and_meetup_followups.sql` | `473432d2f61d3c8479e5bc9f8832b3c1b0270fe9bfd3e4a5700ff30a0c4cba67` | 8 | 1061 | `cacc2496e4727f03f974317a04216236a58739c3064197b67504b67201152b05` |

#### SQL client directives

| PRECHECK or VERIFY file | Remove line | File SHA-256 | Sent SQL SHA-256 |
|---|---:|---|---|
| `PRECHECK_20261223073549_write_retries_and_meetup_followups.sql` | 2 | `ce108e5c1aeafe1e2154591c8c16eb6b1d563ca09bc49dac9c17831cef2a209a` | `ff7afb9a62731ae1b8181a798dd16b91d977e8921be8ffc6caff7bb8e9981baa` |
| `VERIFY_20261223073549_write_retries_and_meetup_followups.sql` | 6 | `93b1eb9f76bbe9f51678ac734f1737ea21cca5f356489ae602cfee8aaf7588d5` | `d8469df2b7b8e6b0f15494fe6da861c3804dfd98fa216eb5aff41721590c479f` |
| `VERIFY_20261223014707_block_boundary_allows_closing.sql` | 2 | `b0c980fa1e439c6ccb04d090264e55ec45dd06efc193e369f23025446d33cab3` | `9c46d0517f4fc7763b0be3c54c09c2b006b6522441e84b48cc9b68a59806aba5` |
| `VERIFY_20261223014705_moderation_latin_word_start.sql` | 2 | `c7b5fdd7aed39023edf24c6c52215e0b36b20886dbb71ee0835a8eeca1ffbf5a` | `53187b830d84d58c319b4d6b82cf8bcca8ba57776da3b1757054cf33c105f585` |
| `VERIFY_20261222182610_listing_sold_without_buyer.sql` | 2 | `c2cd3f6a95749ff84681645dd36a25c45fe29d238bcccb66980e96b84d849e7d` | `194524e7221d907a1d7acb1e78e0755f2b8af01918a0f82b078ff370a1ac86e1` |
| `VERIFY_20261222180810_community_reply_survives_parent.sql` | 2 | `ff47cd6404973217b5d858dee8d132db42a6df26611bd79b850967d391048b47` | `e33a1e45c4ded6e5729e7fe06dc9e43e7367669269619cdf4b8ab5aad656f5d1` |
| `VERIFY_20261216144317_community_public_content_invisible.sql` | 2 | `a900d827d82b5c1c232687316cfefafebbfef3321349b003546e452f80c76f15` | `4150a33cd82f46038bb04c3b1e03beb15611a27fd0e0b95cc25b45b0c2fd5e87` |
| `VERIFY_20261207155104_community_campus_manual.sql` | 3 | `2ef9161b8348bda5484bdd48772d119ef9b1ddbe192e038712b7b1c12a3356f8` | `f8c9f71c9fc8a9f93f8f89ee1b75ebe351898d670249641b9a0c4219a736e528` |
| `VERIFY_20261125004742_community_event_sync_cap.sql` | 3 | `9100124c52d6c9524b4a28ce24a9bf7b67f0dfc460f8e5f458fc2c4729b36f5d` | `f73ce24d57fc8fa638e82ef66de6efe21e163883afa0e51bbfcc95032851d1e7` |
| `VERIFY_reply_notice_switch.sql` | 19 | `5b07b7308f7c825273af387ad15749eac8fc98947730a4bbeb0d67e5e88caa82` | `201b50abd79e145736d32e2ff3682da2d61578f1fca129ef4c80208b5d8c6ebe` |

#### Before every run

- `COMMUNITY_SYNC_CAMPUS_EVENTS` is not set in any Vercel environment; otherwise stop.
- A ledger read by name must hold `20261216144317_community_public_content_invisible`, `20261222180810_community_reply_survives_parent`, `20261222182610_listing_sold_without_buyer`, `20261223014705_moderation_latin_word_start` and `20261223014707_block_boundary_allows_closing`; otherwise stop.
- `SELECT singleton, enabled FROM private.community_member_event_config;` returns exactly one row with singleton true and enabled true (the member switch was turned on in both databases on 2026-12-18; if it is turned off again, change this line and step 3 before running this section); otherwise stop.
- `SELECT singleton, enabled FROM private.community_reply_notice_config;` returns exactly one row with singleton true and enabled true (the reply switch was turned on in both databases on 2026-12-12; if it is turned off again, change this line and step 11 before running this section); otherwise stop.

#### Application steps

| Step | Operation | File | Expected NOTICE |
|---:|---|---|---|
| 1 | PRECHECK | `PRECHECK_20261223073549_write_retries_and_meetup_followups.sql` | none |
| 2 | APPLY | `20261223073549_write_retries_and_meetup_followups.sql` | none |
| 3 | VERIFY | `VERIFY_20261223073549_write_retries_and_meetup_followups.sql` | `community_member_events_switch\|enabled=t` |
| 4 | VERIFY | `VERIFY_20261223014707_block_boundary_allows_closing.sql` | `block_boundary_allows_closing_verified` |
| 5 | VERIFY | `VERIFY_20261223014705_moderation_latin_word_start.sql` | `moderation_latin_word_start_verified` |
| 6 | VERIFY | `VERIFY_20261222182610_listing_sold_without_buyer.sql` | `listing_sold_without_buyer_verified` |
| 7 | VERIFY | `VERIFY_20261222180810_community_reply_survives_parent.sql` | `community_reply_survives_parent_verified` |
| 8 | VERIFY | `VERIFY_20261216144317_community_public_content_invisible.sql` | `community_public_content_invisible_verified` |
| 9 | VERIFY | `VERIFY_20261207155104_community_campus_manual.sql` | `community_campus_manual_verified` |
| 10 | VERIFY | `VERIFY_20261125004742_community_event_sync_cap.sql` | `community_event_sync_cap_verified` |
| 11 | VERIFY | `VERIFY_reply_notice_switch.sql` | `community_reply_notice_switch\|enabled=t` |

In this section the Expected NOTICE column is what each file raises, with each switch notice at the state this
section requires; a fresh psql replay prints both switches at their default, enabled=f, and the hosted endpoint
returns no NOTICE, so there each step is judged only by the rule at the top of this section.
The order is `20261223073549` (K). After step 11 run the two switch reads above; each
must still return one row with enabled true. A run on a database goes from its starting
step through step 11. Steps 4-11 are part of the release, not an optional extra: a run that
stops after step 3 has not finished. Never run the two databases at the same time.
Step 2 replaces six function bodies and adds one function; it locks no table and writes no row, and
posts, offers, answers to meetups, the listing worker and the reminder job go on while it runs.

From step 2 on, `VERIFY_20261223073549_write_retries_and_meetup_followups.sql` is the file that checks the six
functions K replaces and the one it adds, and it carries on every other check of
`VERIFY_20261216021530_community_member_invisible.sql`, the member switch line included: wherever the
Member events switch and Reply notice switch sections below name that file, this one is run instead.
`VERIFY_20261216021530_community_member_invisible.sql` pins the body of `public.rl_posts_before_insert()`
that K replaced, so it stops there by design and is not a step of this or any later release.
`VERIFY_20261114015420_restricted_account_writes.sql`, which has stopped by design since J, now stops
earlier, at `public.make_offer(uuid,numeric,uuid,text)`.
These are the exact first errors from deliberately running the two files, expected diagnostic results, not
release success gates:

- After `20261223073549`, VERIFY_20261216021530:
  `community_member_events_function_body:public.rl_posts_before_insert():7aecc81b9911dc0309bbae2545afe3c8:unchanged`.
- After `20261223073549`, VERIFY_20261114015420:
  `restricted_account_writes_function_body:public.make_offer(uuid,numeric,uuid,text):c8aac4363588760326680d528cb6fc33`.

#### If a step fails

Stop at the first failure. Record the HTTP status and the first line of the error.
Do not edit the ledger, do not create, replace or drop a function or a trigger by hand, and read
the ledger by name before sending any APPLY again.

| Failure | State of the database | Next |
|---|---|---|
| PRECHECK fails | This run changed nothing; `write_retries_and_meetup_followups_precheck_already_applied` means K was applied before this run, and `write_retries_and_meetup_followups_precheck_missing_j` means J was not | Stop. Fix nothing on the database; the release owner reviews the error. |
| APPLY: committed | The ledger holds the stem | Continue at the VERIFY step: step 3. |
| APPLY: absent | The ledger does not hold the stem after repeated reads | Stop. Only with the release owner's approval, rerun from that migration's PRECHECK. |
| APPLY: unknown | No ledger read succeeded | Send nothing until a ledger read by name succeeds. |
| VERIFY of K fails | K is applied but not as reviewed | Stop. Follow Migration roll-forward. |
| Steps 4-11 or a switch read fail | K is applied | Stop. Change no switch. Revise this section and its test first. |

A ledger read by name for `20261223073549_write_retries_and_meetup_followups` gives the starting step:

| Ledger holds | Start at step |
|---|---:|
| `20261223073549_write_retries_and_meetup_followups` absent | 1 |
| `20261223073549_write_retries_and_meetup_followups` | 3 |

Migration K redefines six functions in place without changing a signature, owner, attribute or
grant, and adds `public.admin_list_target_reports(text,uuid,integer)`, which `service_role` alone may
execute; it adds, drops and changes no table and no trigger and writes no row. It comes after J, and,
unlike J, its change must not merge first: the admin API of the same change calls the added function
and the meetup card shows the refusal K introduces. The order is: G, H, I and J pass on both
databases, then this sequence runs on staging, then on production, and the change (branch T) does not
merge until K is on both databases, that is until this sequence has passed step 11 on each.
The RPC check in CI reads only the calls in `app/src`; it does not see a function that only
`service_role` may execute, so step 3 is what shows, on each database, that
`admin_list_target_reports` exists, runs as its owner on a fixed search_path and is granted to
`service_role` alone. Until this sequence has passed step 2 on a database, a second post without text
inside a minute is refused there as `duplicate_post`; a saved search matches only a listing that holds
its whole keyword as one unbroken string; an offer or a counter-offer sent again after a lost answer is
written a second time or refused; the report detail shows the reason of the newest report only; a
meetup proposal can be accepted long after the time it names; and a buyer is reminded of a meetup for a
listing since sold to someone else. After it none of these happens: a listing job at the saved-search
stage waits up to ten minutes for the English translation of its listing
(`docs/admin/BACKGROUND_JOBS.md`), and accepting a proposal more than two hours past its time is
answered `meetup_time_passed`, while declining and rescheduling it stay open. A reminder that was
already queued when the sale was recorded is still sent. Until this sequence has passed step 2 on a
database, `scripts/schema-drift-probe.mjs` lists `public.admin_list_target_reports` as missing there;
that is expected, not drift. It does not compare the six redefined bodies, so only the ledger and
`VERIFY_20261223073549_write_retries_and_meetup_followups.sql` show whether K is applied on a database.

### Post translation server-owned release

Run this sequence once for each database, staging first, then production, after the
Write retries and meetup follow-ups release above has passed step 11 there. One run applies L
alone. Migration K (`20261223073549_write_retries_and_meetup_followups`) is released before L: on each
database the order is K, then this sequence.
The release owner applies the reviewed files; this
checklist does not authorize an agent to apply hosted migrations or merge a PR.
Remove only the lines listed below, apply through the ledger-aware migrations
endpoint under the full filename stem, and send each PRECHECK and VERIFY as its
own request through the Management API SQL endpoint as the database owner, not
through a read-only role: steps 3 and 6 call functions that no read-only role may
execute, so they need the owner. Each file still
opens its own read-only transaction. Before sending a PRECHECK or VERIFY, check that it contains
`SET TRANSACTION READ ONLY`, ends in `ROLLBACK;` and contains no `COMMIT;`. Through it,
a PRECHECK or VERIFY step passes only when the
response is HTTP 200 or 201 and the body is exactly the empty JSON array `[]`; any
other status, any other body or no response fails the step. An APPLY passes only
when the migrations endpoint returns HTTP 200 or 201 and a fresh ledger read then
holds its full filename stem.

#### Migration bytes

| Migration file | File SHA-256 | BEGIN line | COMMIT line | Sent SQL SHA-256 |
|---|---|---:|---:|---|
| `20261223172050_post_translation_server_owned.sql` | `599d84af8f0b31bdd8bd4a1b0bed439f3fe9adfcf12e21b402bb6916929854a4` | 6 | 165 | `e23418c606858df6e7132dfb7c4b6384b9fc7c1e6a1b95a76f7a49c7cf2432af` |

#### SQL client directives

| PRECHECK or VERIFY file | Remove line | File SHA-256 | Sent SQL SHA-256 |
|---|---:|---|---|
| `PRECHECK_20261223172050_post_translation_server_owned.sql` | 2 | `c10ec566d6ec036c35448922a5c4b9f18138c1186303a555dd561cc0cc80c30f` | `0c932ead8c04cd0f91b389c4d50a01893c7a7690a51c23b3eec11a970f77037c` |
| `VERIFY_20261223172050_post_translation_server_owned.sql` | 8 | `bfec3c8e92e1353116fa2703a870a04b3a7f74557dfc2d7a388120cb0d1ec810` | `aa00b75b155b7440468417bfaece288a21ed13338f9ccf64dc306e1eb34be537` |
| `VERIFY_20261223014707_block_boundary_allows_closing.sql` | 2 | `b0c980fa1e439c6ccb04d090264e55ec45dd06efc193e369f23025446d33cab3` | `9c46d0517f4fc7763b0be3c54c09c2b006b6522441e84b48cc9b68a59806aba5` |
| `VERIFY_20261223014705_moderation_latin_word_start.sql` | 2 | `c7b5fdd7aed39023edf24c6c52215e0b36b20886dbb71ee0835a8eeca1ffbf5a` | `53187b830d84d58c319b4d6b82cf8bcca8ba57776da3b1757054cf33c105f585` |
| `VERIFY_20261222182610_listing_sold_without_buyer.sql` | 2 | `c2cd3f6a95749ff84681645dd36a25c45fe29d238bcccb66980e96b84d849e7d` | `194524e7221d907a1d7acb1e78e0755f2b8af01918a0f82b078ff370a1ac86e1` |
| `VERIFY_20261222180810_community_reply_survives_parent.sql` | 2 | `ff47cd6404973217b5d858dee8d132db42a6df26611bd79b850967d391048b47` | `e33a1e45c4ded6e5729e7fe06dc9e43e7367669269619cdf4b8ab5aad656f5d1` |
| `VERIFY_20261207155104_community_campus_manual.sql` | 3 | `2ef9161b8348bda5484bdd48772d119ef9b1ddbe192e038712b7b1c12a3356f8` | `f8c9f71c9fc8a9f93f8f89ee1b75ebe351898d670249641b9a0c4219a736e528` |
| `VERIFY_20261125004742_community_event_sync_cap.sql` | 3 | `9100124c52d6c9524b4a28ce24a9bf7b67f0dfc460f8e5f458fc2c4729b36f5d` | `f73ce24d57fc8fa638e82ef66de6efe21e163883afa0e51bbfcc95032851d1e7` |
| `VERIFY_reply_notice_switch.sql` | 19 | `5b07b7308f7c825273af387ad15749eac8fc98947730a4bbeb0d67e5e88caa82` | `201b50abd79e145736d32e2ff3682da2d61578f1fca129ef4c80208b5d8c6ebe` |

#### Before every run

- `COMMUNITY_SYNC_CAMPUS_EVENTS` is not set in any Vercel environment; otherwise stop.
- A ledger read by name must hold `20261216144317_community_public_content_invisible`, `20261222180810_community_reply_survives_parent`, `20261222182610_listing_sold_without_buyer`, `20261223014705_moderation_latin_word_start`, `20261223014707_block_boundary_allows_closing` and `20261223073549_write_retries_and_meetup_followups`; otherwise stop.
- `SELECT singleton, enabled FROM private.community_member_event_config;` returns exactly one row with singleton true and enabled true (the member switch was turned on in both databases on 2026-12-18; if it is turned off again, change this line and step 3 before running this section); otherwise stop.
- `SELECT singleton, enabled FROM private.community_reply_notice_config;` returns exactly one row with singleton true and enabled true (the reply switch was turned on in both databases on 2026-12-12; if it is turned off again, change this line and step 10 before running this section); otherwise stop.

#### Application steps

| Step | Operation | File | Expected NOTICE |
|---:|---|---|---|
| 1 | PRECHECK | `PRECHECK_20261223172050_post_translation_server_owned.sql` | none |
| 2 | APPLY | `20261223172050_post_translation_server_owned.sql` | none |
| 3 | VERIFY | `VERIFY_20261223172050_post_translation_server_owned.sql` | `community_member_events_switch\|enabled=t` |
| 4 | VERIFY | `VERIFY_20261223014707_block_boundary_allows_closing.sql` | `block_boundary_allows_closing_verified` |
| 5 | VERIFY | `VERIFY_20261223014705_moderation_latin_word_start.sql` | `moderation_latin_word_start_verified` |
| 6 | VERIFY | `VERIFY_20261222182610_listing_sold_without_buyer.sql` | `listing_sold_without_buyer_verified` |
| 7 | VERIFY | `VERIFY_20261222180810_community_reply_survives_parent.sql` | `community_reply_survives_parent_verified` |
| 8 | VERIFY | `VERIFY_20261207155104_community_campus_manual.sql` | `community_campus_manual_verified` |
| 9 | VERIFY | `VERIFY_20261125004742_community_event_sync_cap.sql` | `community_event_sync_cap_verified` |
| 10 | VERIFY | `VERIFY_reply_notice_switch.sql` | `community_reply_notice_switch\|enabled=t` |

In this section the Expected NOTICE column is what each file raises, with each switch notice at the state this
section requires; a fresh psql replay prints both switches at their default, enabled=f, and the hosted endpoint
returns no NOTICE, so there each step is judged only by the rule at the top of this section.
The order is `20261223172050` (L). After step 10 run the two switch reads above; each
must still return one row with enabled true. A run on a database goes from its starting
step through step 10. Steps 4-10 are part of the release, not an optional extra: a run that
stops after step 3 has not finished. Never run the two databases at the same time.
Step 2 takes back one column privilege and adds one function and one trigger; it writes no row.
Adding the trigger takes a SHARE ROW EXCLUSIVE lock on `public.posts`: writes to posts wait while
step 2 waits for that lock (at most 5 seconds) and for the moment it holds it, and reads go on. If it
does not get the lock, the database is unchanged and the step shows as `APPLY: absent` below.

From step 2 on, `VERIFY_20261223172050_post_translation_server_owned.sql` is the file that checks what L issues,
and it carries on every other check of three files that pin what L changes: the triggers of
`public.posts` without the one L adds (`VERIFY_20261223073549_write_retries_and_meetup_followups.sql` and
`VERIFY_20261216144317_community_public_content_invisible.sql`) and the column privilege L takes back
(`VERIFY_20261112120000_community_post_topics.sql`). The three stop there by design and are not a step of
this or any later release. The member switch line is among the checks carried on: wherever the
Member events switch and Reply notice switch sections below name
`VERIFY_20261223073549_write_retries_and_meetup_followups.sql`, this one is run instead.
These are the exact first errors from deliberately running the three files, expected diagnostic results, not
release success gates:

- After `20261223172050`, VERIFY_20261223073549_write_retries_and_meetup_followups.sql:
  `community_member_events_topic_triggers:aa_restricted_account_write:19,authoritative_public_write_boundary:23,community_events_follow_topic:17,enforce_actor_posts:7,enforce_post_translation_server_owned:7,enqueue_moderation_media_cleanup:21,guard_moderation_status:19,invalidate_post_english:19,moderate_posts:23,queue_public_post_english:29,serialize_public_write_actor:7,set_posts_updated_at:19,trg_rl_posts_before_insert:7,validate_post_topic:23`.
- After `20261223172050`, VERIFY_20261216144317_community_public_content_invisible.sql:
  `community_public_content_invisible_triggers:public.posts:aa_restricted_account_write:19,authoritative_public_write_boundary:23,community_events_follow_topic:17,enforce_actor_posts:7,enforce_post_translation_server_owned:7,enqueue_moderation_media_cleanup:21,guard_moderation_status:19,invalidate_post_english:19,moderate_posts:23,queue_public_post_english:29,serialize_public_write_actor:7,set_posts_updated_at:19,trg_rl_posts_before_insert:7,validate_post_topic:23`.
- After `20261223172050`, VERIFY_20261112120000_community_post_topics.sql:
  `community_topics_update_acl_drift:<NULL>`.

The two July ACL inventories were already red before L. Their mismatch counts change from 36 to 37 and
from 17 to 18, respectively. These exact first errors after L are expected diagnostics, not release gates;
both files remain unchanged:

- After `20261223172050`, VERIFY_20260718_reconcile_app_table_acl_boundaries.sql:
  `verify_failed: column ACL mismatch count 37`.
- After `20261223172050`, VERIFY_20260719151729_reconcile_plaza_base_table_acl.sql:
  `verify_failed: Plaza column ACL mismatch count 18`.

`REGRESSION_20261114015420_restricted_account_writes.sql` is unchanged. On a database that holds L, 30 of
its 3390 cases fail by design: `B14-post-i18n`, once for each of its 30 account states, writes
`posts.content_i18n` as a member, which L answers with 42501 for every member. The other 3360 cases pass,
and `REGRESSION_20261223172050_post_translation_server_owned.sql` carries that check on: the author, another
member, a visitor and an account under a restriction are all refused. Neither file is a step of this
sequence; both write, and are for a disposable database only.

On a database that holds L, `supabase/_ops/20260717143200_fix_moderation_status_enum_guard_regression.sql` stops at
lines 69-71 with `permission denied for table posts`: it writes `posts.content_i18n` as a member, and L
takes back that column's UPDATE privilege. This is an expected diagnostic, not a release gate. The file
remains unchanged and is for a disposable database only.

#### If a step fails

Stop at the first failure. Record the HTTP status and the first line of the error.
Do not edit the ledger, do not create, replace or drop a function or a trigger and do not grant or revoke
a privilege by hand, and read the ledger by name before sending any APPLY again.

| Failure | State of the database | Next |
|---|---|---|
| No answer to a PRECHECK, VERIFY or switch read | Not judged: there was no response, or the status was not 200, 201 or 400 and the body names no Postgres error. That request changed nothing, and the ledger says whether L is applied | Stop. Only with the release owner's approval, run again from the starting step the ledger gives. |
| PRECHECK fails | This run changed nothing; `post_translation_server_owned_precheck_already_applied` means L was applied before this run, and `post_translation_server_owned_precheck_missing_k` means K was not | Stop. Fix nothing on the database; the release owner reviews the error. |
| APPLY: committed | The ledger holds the stem | Continue at the VERIFY step: step 3. |
| APPLY: absent | The ledger does not hold the stem after repeated reads | Stop. Only with the release owner's approval, rerun from that migration's PRECHECK. |
| APPLY: unknown | No ledger read succeeded | Send nothing until a ledger read by name succeeds. |
| VERIFY of L fails | L is applied but not as reviewed | Stop. Follow Migration roll-forward. |
| Steps 4-10 or a switch read fail | L is applied | Stop. Change no switch. Revise this section and its test first. |

A ledger read by name for `20261223172050_post_translation_server_owned` gives the starting step:

| Ledger holds | Start at step |
|---|---:|
| `20261223172050_post_translation_server_owned` absent | 1 |
| `20261223172050_post_translation_server_owned` | 3 |

Migration L takes back from `authenticated` the UPDATE privilege on `posts.content_i18n` and adds
`private.enforce_post_translation_server_owned()`, which no API role may execute, with the trigger of
the same name on new rows of `public.posts`; it changes no table, row, index or policy and no existing
function, trigger or other privilege. It comes after K. L and the client of the same change (branch P)
do not depend on each other: that client sends a post's text once and writes no translation of its own,
which is right on a database with or without L, and L needs no client change. So this sequence may run
on both databases first and the change may merge afterwards; the order is: K has passed on both
databases, then this sequence runs on staging, then on production, and the change merges before or
after it. After step 2 the translations of a post are written by the server: a member's new post holds
no translation map, or its own text under each language the map names. Maps with a wrong shape, language
or size are still refused by the write boundary with their existing identifiers. Only a well-formed map
with a value that differs from the post's own text is answered
`public_write_boundary:post_content_i18n_original_only`; writing the map of an existing post is answered
with 42501 for every member and visitor. The translation job still writes the English of a Chinese post
and leaves the original as it was, an English post is still translated for a Chinese reader when it is
viewed, and a post that holds only photos, the topic of a member's event and the discussion topic an
administrator opens for an organization's event are written as before. A page that was opened before
the client change still sends a translation of its own after publishing; on a database that holds L
that write is refused, the page writes one console warning (`[plaza] update post translation failed`)
and the published post is as it was. Until this sequence has passed step 2 on a database,
`scripts/schema-drift-probe.mjs` lists the function `private.enforce_post_translation_server_owned` and
the trigger `enforce_post_translation_server_owned` as missing there; that is expected, not drift. It
reads no privilege, so only the ledger and `VERIFY_20261223172050_post_translation_server_owned.sql` show
whether L is applied in full on a database.

### Write limits and moderation release

Run this sequence once for each database, staging first, then production, after the
Post translation server-owned release above has passed step 10 there. One run applies N
alone. Migration L (`20261223172050_post_translation_server_owned`) is released before N.
The release owner applies the reviewed files; this checklist does not authorize an agent to
apply hosted migrations or merge a PR. Remove only the lines listed below, apply through the
ledger-aware migrations endpoint under the full filename stem, and send each PRECHECK and
VERIFY as its own request through the Management API SQL endpoint as the database owner,
not through a read-only role: steps 3 and 6 call functions that need the owner. Each file
opens its own read-only transaction. Before sending a PRECHECK or VERIFY, check that it contains
`SET TRANSACTION READ ONLY`, ends in `ROLLBACK;` and contains no `COMMIT;`. Through it,
a PRECHECK or VERIFY step passes only when the response is HTTP 200 or 201 and the body is exactly
the empty JSON array `[]`; any other status, any other body or no response fails the step.
An APPLY passes only when the migrations endpoint returns HTTP 200 or 201 and a fresh ledger
read then holds its full filename stem.

#### Migration bytes

| Migration file | File SHA-256 | BEGIN line | COMMIT line | Sent SQL SHA-256 |
|---|---|---:|---:|---|
| `20261223172052_write_limits_and_moderation.sql` | `6f75b5f894f27071e80bf60fdc75a2bd7c34aff041337f0ff6f6635be68e7af2` | 5 | 1681 | `913c579037eea686dd768c0b177cf46d7afb1eeca1282de476f10100d5fc4706` |

#### SQL client directives

| PRECHECK or VERIFY file | Remove line | File SHA-256 | Sent SQL SHA-256 |
|---|---:|---|---|
| `PRECHECK_20261223172052_write_limits_and_moderation.sql` | 2 | `ac00deefbe99a97abf56c788558368cfb8973a92dc77f48f210a43a8ac821be7` | `15895456f5cddc3a31cc49dd590ebda536098e80b7cad4c97dc64baf389780b3` |
| `VERIFY_20261223172052_write_limits_and_moderation.sql` | 5 | `6c6b0300f347c9c531a3af7777c497a6e3d4b7c612d418142cd5ed689711c4b5` | `566d4ecce888d310e78f8cd4071874c0b33bf79aa8072b61fac6974c654ae210` |
| `VERIFY_20261223014707_block_boundary_allows_closing.sql` | 2 | `b0c980fa1e439c6ccb04d090264e55ec45dd06efc193e369f23025446d33cab3` | `9c46d0517f4fc7763b0be3c54c09c2b006b6522441e84b48cc9b68a59806aba5` |
| `VERIFY_20261223014705_moderation_latin_word_start.sql` | 2 | `c7b5fdd7aed39023edf24c6c52215e0b36b20886dbb71ee0835a8eeca1ffbf5a` | `53187b830d84d58c319b4d6b82cf8bcca8ba57776da3b1757054cf33c105f585` |
| `VERIFY_20261222182610_listing_sold_without_buyer.sql` | 2 | `c2cd3f6a95749ff84681645dd36a25c45fe29d238bcccb66980e96b84d849e7d` | `194524e7221d907a1d7acb1e78e0755f2b8af01918a0f82b078ff370a1ac86e1` |
| `VERIFY_20261222180810_community_reply_survives_parent.sql` | 2 | `ff47cd6404973217b5d858dee8d132db42a6df26611bd79b850967d391048b47` | `e33a1e45c4ded6e5729e7fe06dc9e43e7367669269619cdf4b8ab5aad656f5d1` |
| `VERIFY_20261207155104_community_campus_manual.sql` | 3 | `2ef9161b8348bda5484bdd48772d119ef9b1ddbe192e038712b7b1c12a3356f8` | `f8c9f71c9fc8a9f93f8f89ee1b75ebe351898d670249641b9a0c4219a736e528` |
| `VERIFY_20261125004742_community_event_sync_cap.sql` | 3 | `9100124c52d6c9524b4a28ce24a9bf7b67f0dfc460f8e5f458fc2c4729b36f5d` | `f73ce24d57fc8fa638e82ef66de6efe21e163883afa0e51bbfcc95032851d1e7` |
| `VERIFY_reply_notice_switch.sql` | 19 | `5b07b7308f7c825273af387ad15749eac8fc98947730a4bbeb0d67e5e88caa82` | `201b50abd79e145736d32e2ff3682da2d61578f1fca129ef4c80208b5d8c6ebe` |

#### Before every run

- `COMMUNITY_SYNC_CAMPUS_EVENTS` is not set in any Vercel environment; otherwise stop.
- A ledger read by name must hold `20261216144317_community_public_content_invisible`, `20261222180810_community_reply_survives_parent`, `20261222182610_listing_sold_without_buyer`, `20261223014705_moderation_latin_word_start`, `20261223014707_block_boundary_allows_closing`, `20261223073549_write_retries_and_meetup_followups` and `20261223172050_post_translation_server_owned`; otherwise stop.
- `SELECT singleton, enabled FROM private.community_member_event_config;` returns exactly one row with singleton true and enabled true (if the switch is turned off again, change this line and step 3 before running this section); otherwise stop.
- `SELECT singleton, enabled FROM private.community_reply_notice_config;` returns exactly one row with singleton true and enabled true (if the switch is turned off again, change this line and step 10 before running this section); otherwise stop.

#### Application steps

| Step | Operation | File | Expected NOTICE |
|---:|---|---|---|
| 1 | PRECHECK | `PRECHECK_20261223172052_write_limits_and_moderation.sql` | none |
| 2 | APPLY | `20261223172052_write_limits_and_moderation.sql` | none |
| 3 | VERIFY | `VERIFY_20261223172052_write_limits_and_moderation.sql` | `community_member_events_switch\|enabled=t` |
| 4 | VERIFY | `VERIFY_20261223014707_block_boundary_allows_closing.sql` | `block_boundary_allows_closing_verified` |
| 5 | VERIFY | `VERIFY_20261223014705_moderation_latin_word_start.sql` | `moderation_latin_word_start_verified` |
| 6 | VERIFY | `VERIFY_20261222182610_listing_sold_without_buyer.sql` | `listing_sold_without_buyer_verified` |
| 7 | VERIFY | `VERIFY_20261222180810_community_reply_survives_parent.sql` | `community_reply_survives_parent_verified` |
| 8 | VERIFY | `VERIFY_20261207155104_community_campus_manual.sql` | `community_campus_manual_verified` |
| 9 | VERIFY | `VERIFY_20261125004742_community_event_sync_cap.sql` | `community_event_sync_cap_verified` |
| 10 | VERIFY | `VERIFY_reply_notice_switch.sql` | `community_reply_notice_switch\|enabled=t` |

In this section the Expected NOTICE column is what each file raises, with each switch notice at the state this
section requires; a fresh psql replay prints both switches at their default, enabled=f, and the hosted endpoint
returns no NOTICE, so there each step is judged only by the rule at the top of this section.
The order is `20261223172052` (N). After step 10 run the two switch reads above; each
must still return one row with enabled true. A run on a database goes from its starting
step through step 10. Steps 4-10 are part of the release, not an optional extra: a run that
stops after step 3 has not finished. Never run the two databases at the same time.
Step 2 replaces nine function bodies and adds two functions; it changes no table, row, index,
trigger or policy, and no declaration or grant of an existing function.

From step 2 on, `VERIFY_20261223172052_write_limits_and_moderation.sql` checks N and carries every check of
`VERIFY_20261223172050_post_translation_server_owned.sql` with the five body fingerprints N replaces.
The member switch notice is retained. Wherever the Member events switch and Reply notice switch
sections below name VERIFY of L, run VERIFY of N instead. The earlier files remain unchanged;
the first reported object changes in the following four files. These first errors are expected
diagnostic results, not release success gates:

- After `20261223172052`, VERIFY_20261223172050:
  `write_retries_and_meetup_followups_function_body:public.make_offer(uuid,numeric,uuid,text):862d3e864331357710ae9b9aa16c4def`.
- After `20261223172052`, VERIFY_20261223073549:
  `write_retries_and_meetup_followups_function_body:public.make_offer(uuid,numeric,uuid,text):862d3e864331357710ae9b9aa16c4def`.
- After `20261223172052`, VERIFY_20261216144317:
  `community_public_content_invisible_function_body:private.enforce_public_write_payload_boundary():4dcb398473a5b2a2afa69433b9e53f38`.
- After `20261223172052`, VERIFY_20261114015420:
  `restricted_account_writes_function_body:public.make_offer(uuid,numeric,uuid,text):862d3e864331357710ae9b9aa16c4def`.

The two July ACL inventory diagnostics and the two frozen regression exceptions recorded in the
L section remain in force. In particular, `REGRESSION_20261114015420_restricted_account_writes.sql`
still has exactly the 30 `B14-post-i18n` cases described there; its other 3360 cases must pass.
The remaining frozen regression outcomes must stay the same before and after N.
`REGRESSION_20261223172052_write_limits_and_moderation.sql` writes rollback-only fixtures and is for a disposable
database only; it is not a step of this hosted sequence.

#### If a step fails

Stop at the first failure. Record the HTTP status and the first line of the error.
Do not edit the ledger, do not create, replace or drop a function or a trigger and do not grant or revoke
a privilege by hand, and read the ledger by name before sending any APPLY again.

| Failure | State of the database | Next |
|---|---|---|
| No answer to a PRECHECK, VERIFY or switch read | Not judged: there was no response, or the status was not 200, 201 or 400 and the body names no Postgres error. That request changed nothing, and the ledger says whether N is applied | Stop. Only with the release owner's approval, run again from the starting step the ledger gives. |
| PRECHECK fails | This run changed nothing; `write_limits_and_moderation_precheck_already_applied` means N was applied before this run, and `write_limits_and_moderation_precheck_missing_l` means L is not present as required | Stop. Fix nothing on the database; the release owner reviews the error. |
| APPLY: committed | The ledger holds the stem | Continue at the VERIFY step: step 3. |
| APPLY: absent | The ledger does not hold the stem after repeated reads | Stop. Only with the release owner's approval, rerun from that migration's PRECHECK. |
| APPLY: unknown | No ledger read succeeded | Send nothing until a ledger read by name succeeds. |
| VERIFY of N fails | N is applied but not as reviewed | Stop. Follow Migration roll-forward. |
| Steps 4-10 or a switch read fail | N is applied | Stop. Change no switch. Revise this section and its test first. |

A ledger read by name for `20261223172052_write_limits_and_moderation` gives the starting step:

| Ledger holds | Start at step |
|---|---:|
| `20261223172052_write_limits_and_moderation` absent | 1 |
| `20261223172052_write_limits_and_moderation` | 3 |

Offers have conversation and hourly limits, and offer notes and meetup fields use the shared
keyword checks. A listing translation updates only the fields translated by that job. The new
`public.requeue_notification_email_delivery(uuid,text)` is executable only by `service_role`
and returns explicitly refused deliveries to the digest pool. Item report snapshots retain the
complete translation maps that are present and nonempty when the report is made; other snapshot
fields and mapless reports retain their existing form. The new `private.is_reserved_nickname(text)`
is internal and is shared by profile and signup writes. The owner sets a staff nickname through
direct SQL with no request role claim; authenticated and service_role profile writes use the
shared nickname checks.

Until step 2 has passed on a database, `scripts/schema-drift-probe.mjs` lists
`public.requeue_notification_email_delivery` and `private.is_reserved_nickname` as missing
there; that is expected, not drift. The probe does not compare the nine replaced function
bodies, so only the ledger and `VERIFY_20261223172052_write_limits_and_moderation.sql` show
whether N is applied in full.

After L, apply N on both databases. Merge M only after N is on both databases and P has merged;
after the merge, publish H5 under supervision.


### Email reminder switch release

first staging, then a read-only comparison with production, then production; a mismatch or a stop waits for the owner; after N: O on staging, then production, then merge, then supervised H5. Merged before staging has O, main's RPC check goes red and stops every release; this PR's own checks do not show it

Run this sequence once for each database, staging first, then production, after the
Write limits and moderation release above has passed step 10 there. One run applies O
alone. Migration N (`20261223172052_write_limits_and_moderation`) is released before O.
The release owner applies the reviewed files; this checklist does not authorize an agent to
apply hosted migrations or merge a PR. Remove only the lines listed below, apply through the
ledger-aware migrations endpoint under the full filename stem, and send each PRECHECK and
VERIFY as its own request through the Management API SQL endpoint as the database owner,
not through a read-only role: steps 4 and 7 call functions that need the owner. Each file
opens its own read-only transaction. Before sending a PRECHECK or VERIFY, check that it contains
`SET TRANSACTION READ ONLY`, ends in `ROLLBACK;` and contains no `COMMIT;`. Through it,
a PRECHECK or VERIFY step passes only when the response is HTTP 200 or 201 and the body is exactly
the empty JSON array `[]`; any other status, any other body or no response fails the step.
An APPLY passes only when the migrations endpoint returns HTTP 200 or 201 and a fresh ledger
read then holds its full filename stem.

#### Migration bytes

| Migration file | File SHA-256 | BEGIN line | COMMIT line | Sent SQL SHA-256 |
|---|---|---:|---:|---|
| `20261224165903_email_reminder_switch.sql` | `e1522ad61a8889e7f438d2763404a8549658386f55d009d52f97797f020f984d` | 3 | 62 | `3673b429135a46ac429fee723cd94bd6f506ee5135ff547146cf0447796aab04` |

#### SQL client directives

| PRECHECK or VERIFY file | Remove line | File SHA-256 | Sent SQL SHA-256 |
|---|---:|---|---|
| `PRECHECK_20261224165903_email_reminder_switch.sql` | 2 | `687466096e33c1c900130b1e7a4834097724b18e73a8fe6e62ac671cd3680d00` | `1da0b433a8d9a40c93f2777146b7a2ff60d5253de15f245a8e0844596f4e9431` |
| `VERIFY_20261224165903_email_reminder_switch.sql` | 2 | `3532b9828c75a57486d25b28206ee64c00878f38ebbfd68a41827c11baea90c0` | `eb2cb2f7746572b896c21e8cf65bc6075a1747c31b83716a583abe5f23748ac4` |
| `VERIFY_20261223172052_write_limits_and_moderation.sql` | 5 | `6c6b0300f347c9c531a3af7777c497a6e3d4b7c612d418142cd5ed689711c4b5` | `566d4ecce888d310e78f8cd4071874c0b33bf79aa8072b61fac6974c654ae210` |
| `VERIFY_20261223014707_block_boundary_allows_closing.sql` | 2 | `b0c980fa1e439c6ccb04d090264e55ec45dd06efc193e369f23025446d33cab3` | `9c46d0517f4fc7763b0be3c54c09c2b006b6522441e84b48cc9b68a59806aba5` |
| `VERIFY_20261223014705_moderation_latin_word_start.sql` | 2 | `c7b5fdd7aed39023edf24c6c52215e0b36b20886dbb71ee0835a8eeca1ffbf5a` | `53187b830d84d58c319b4d6b82cf8bcca8ba57776da3b1757054cf33c105f585` |
| `VERIFY_20261222182610_listing_sold_without_buyer.sql` | 2 | `c2cd3f6a95749ff84681645dd36a25c45fe29d238bcccb66980e96b84d849e7d` | `194524e7221d907a1d7acb1e78e0755f2b8af01918a0f82b078ff370a1ac86e1` |
| `VERIFY_20261222180810_community_reply_survives_parent.sql` | 2 | `ff47cd6404973217b5d858dee8d132db42a6df26611bd79b850967d391048b47` | `e33a1e45c4ded6e5729e7fe06dc9e43e7367669269619cdf4b8ab5aad656f5d1` |
| `VERIFY_20261207155104_community_campus_manual.sql` | 3 | `2ef9161b8348bda5484bdd48772d119ef9b1ddbe192e038712b7b1c12a3356f8` | `f8c9f71c9fc8a9f93f8f89ee1b75ebe351898d670249641b9a0c4219a736e528` |
| `VERIFY_20261125004742_community_event_sync_cap.sql` | 3 | `9100124c52d6c9524b4a28ce24a9bf7b67f0dfc460f8e5f458fc2c4729b36f5d` | `f73ce24d57fc8fa638e82ef66de6efe21e163883afa0e51bbfcc95032851d1e7` |
| `VERIFY_reply_notice_switch.sql` | 19 | `5b07b7308f7c825273af387ad15749eac8fc98947730a4bbeb0d67e5e88caa82` | `201b50abd79e145736d32e2ff3682da2d61578f1fca129ef4c80208b5d8c6ebe` |

#### Before every run

- `COMMUNITY_SYNC_CAMPUS_EVENTS` is not set in any Vercel environment; otherwise stop.
- A ledger read by name must hold `20261216144317_community_public_content_invisible`, `20261222180810_community_reply_survives_parent`, `20261222182610_listing_sold_without_buyer`, `20261223014705_moderation_latin_word_start`, `20261223014707_block_boundary_allows_closing`, `20261223073549_write_retries_and_meetup_followups`, `20261223172050_post_translation_server_owned` and `20261223172052_write_limits_and_moderation`; otherwise stop.
- `SELECT singleton, enabled FROM private.community_member_event_config;` returns exactly one row with singleton true and enabled true (if the switch is turned off again, change this line and step 4 before running this section); otherwise stop.
- `SELECT singleton, enabled FROM private.community_reply_notice_config;` returns exactly one row with singleton true and enabled true (if the switch is turned off again, change this line and step 11 before running this section); otherwise stop.

#### Application steps

| Step | Operation | File | Expected NOTICE |
|---:|---|---|---|
| 1 | PRECHECK | `PRECHECK_20261224165903_email_reminder_switch.sql` | none |
| 2 | APPLY | `20261224165903_email_reminder_switch.sql` | none |
| 3 | VERIFY | `VERIFY_20261224165903_email_reminder_switch.sql` | `email_reminder_switch_verified` |
| 4 | VERIFY | `VERIFY_20261223172052_write_limits_and_moderation.sql` | `community_member_events_switch\|enabled=t` |
| 5 | VERIFY | `VERIFY_20261223014707_block_boundary_allows_closing.sql` | `block_boundary_allows_closing_verified` |
| 6 | VERIFY | `VERIFY_20261223014705_moderation_latin_word_start.sql` | `moderation_latin_word_start_verified` |
| 7 | VERIFY | `VERIFY_20261222182610_listing_sold_without_buyer.sql` | `listing_sold_without_buyer_verified` |
| 8 | VERIFY | `VERIFY_20261222180810_community_reply_survives_parent.sql` | `community_reply_survives_parent_verified` |
| 9 | VERIFY | `VERIFY_20261207155104_community_campus_manual.sql` | `community_campus_manual_verified` |
| 10 | VERIFY | `VERIFY_20261125004742_community_event_sync_cap.sql` | `community_event_sync_cap_verified` |
| 11 | VERIFY | `VERIFY_reply_notice_switch.sql` | `community_reply_notice_switch\|enabled=t` |

In this section the Expected NOTICE column is what each file raises, with each switch notice at the state this
section requires; a fresh psql replay prints both switches at their default, enabled=f, and the hosted endpoint
returns no NOTICE, so there each step is judged only by the rule at the top of this section.
The order is `20261224165903` (O). After step 11 run the two switch reads above; each
must still return one row with enabled true. A run on a database goes from its starting
step through step 11. Steps 4-11 are part of the release, not an optional extra: a run that
stops after step 3 has not finished. Never run the two databases at the same time.
Step 2 adds only `public.set_my_email_reminders(boolean)`; it changes no table, row, index,
existing function, trigger or policy. The function uses the caller's identity, changes only
that profile's reminder flag when needed, and is executable only by authenticated callers.
Restricted accounts and existing nicknames can keep choosing their own reminders.

O changes no frozen VERIFY result or first reported object in the full local replay.
The existing diagnostic hand-overs remain in force; no new hand-over is needed.
The two July ACL inventory diagnostics and the two frozen regression exceptions recorded in the
L section remain in force. In particular, `REGRESSION_20261114015420_restricted_account_writes.sql`
still has exactly the 30 `B14-post-i18n` cases described there; its other 3360 cases must pass.
The remaining frozen regression outcomes must stay the same before and after O.
`REGRESSION_20261224165903_email_reminder_switch.sql` writes rollback-only fixtures and is
for a disposable database only; it is not a step of this hosted sequence.

#### If a step fails

Stop at the first failure. Record the HTTP status and the first line of the error.
Do not edit the ledger, do not create, replace or drop a function or a trigger and do not grant or revoke
a privilege by hand, and read the ledger by name before sending any APPLY again.

| Failure | State of the database | Next |
|---|---|---|
| No answer to a PRECHECK, VERIFY or switch read | Not judged: there was no response, or the body was neither a result list nor a Postgres error, or the Postgres error was about the connection, the load, a timeout or a shutdown (SQLSTATE classes 08, 40, 53, 57 and 58, and 55P03 and XX000). That request changed nothing, and the ledger says whether O is applied | Stop. Only with the release owner's approval, run again from the starting step the ledger gives. |
| PRECHECK fails | This run changed nothing; `email_reminder_switch_precheck_already_applied` means O was applied before this run, `email_reminder_switch_precheck_missing_n` means N is not present as required, and `email_reminder_switch_precheck_column` means the existing preference column is not as required | Stop. Fix nothing on the database; the release owner reviews the error. |
| APPLY: committed | The ledger holds the stem | Continue at the VERIFY step: step 3. |
| APPLY: absent | The ledger does not hold the stem after repeated reads | Stop. Only with the release owner's approval, rerun from that migration's PRECHECK. |
| APPLY: unknown | No ledger read succeeded | Send nothing until a ledger read by name succeeds. |
| VERIFY of O fails | O is applied but not as reviewed | Stop. Follow Migration roll-forward. |
| Steps 4-11 or a switch read fail | O is applied | Stop. Change no switch. Revise this section and its test first. |

A ledger read by name for `20261224165903_email_reminder_switch` gives the starting step:

| Ledger holds | Start at step |
|---|---:|
| `20261224165903_email_reminder_switch` absent | 1 |
| `20261224165903_email_reminder_switch` | 3 |

Until step 2 has passed on a database, `scripts/schema-drift-probe.mjs` lists
`public.set_my_email_reminders` as missing there. The ledger and VERIFY of O show whether
it is applied in full. Apply O on both databases before merging S; publish H5 under
supervision after that merge.


### Saved search ride route release

after O: Q on staging, then a read-only comparison with production, then production; a mismatch or a stop waits for the owner; then merge, then supervised H5; a page released first would promise what the job does not do yet; after Q: the word list on staging, then a read-only comparison with production, then production, all before the merge

Run this sequence once for each database, staging first, then production, after the
Email reminder switch release above has passed step 11 there. One run applies Q
alone. Migration O (`20261224165903_email_reminder_switch`) is released before Q.
The release owner applies the reviewed files; this checklist does not authorize an agent to
apply hosted migrations or merge a PR. Remove only the lines listed below, apply through the
ledger-aware migrations endpoint under the full filename stem, and send each PRECHECK and
VERIFY as its own request through the Management API SQL endpoint as the database owner,
not through a read-only role: steps 3 and 7 call functions that need the owner. Each file
opens its own read-only transaction. Before sending a PRECHECK or VERIFY, check that it contains
`SET TRANSACTION READ ONLY`, ends in `ROLLBACK;` and contains no `COMMIT;`. Through it,
a PRECHECK or VERIFY step passes only when the response is HTTP 200 or 201 and the body is exactly
the empty JSON array `[]`; any other status, any other body or no response fails the step.
An APPLY passes only when the migrations endpoint returns HTTP 200 or 201 and a fresh ledger
read then holds its full filename stem.

The read-only comparison with production comes after staging has passed step 11 and before
step 1 on production. On production it reads the ledger by name, as under Before every run, and
runs each VERIFY of steps 4-11 once: they say nothing of Q and pass without it. Between the two
databases it compares fingerprints of functions, triggers, policies, indexes, columns and tables.
Take the same fingerprints once before step 1 on staging: the two databases differ in a few older places, mostly comments and spacing. What was different then is no mismatch. The bodies of `public.process_listing_notification_job(integer)` and `private.enforce_public_write_payload_boundary()` are the two differences Q adds; any other new one, or any step that fails, is a mismatch: stop and wait for the owner.

#### Migration bytes

| Migration file | File SHA-256 | BEGIN line | COMMIT line | Sent SQL SHA-256 |
|---|---|---:|---:|---|
| `20261229171725_saved_search_ride_route.sql` | `288e0b8722514865db2da2c2447e6cbaf5c6c84ad7c1d8b429e85753ec24f696` | 10 | 357 | `0eaea0e0ff86d4ac7982d5ce8e05070d15ac475245e31139b90dce3c89daeff8` |

#### SQL client directives

| PRECHECK or VERIFY file | Remove line | File SHA-256 | Sent SQL SHA-256 |
|---|---:|---|---|
| `PRECHECK_20261229171725_saved_search_ride_route.sql` | 2 | `5d65fc257d0b923ce332669e13f4097224a1fec2f894f9ba1bce4b99d10150ca` | `d05629580487b1d847beea85cb6f760fcbc4d1df954729680d2f576b7f59a4d5` |
| `VERIFY_20261229171725_saved_search_ride_route.sql` | 6 | `4745bf8b8cc8511e86f1fb17a2aa76843acdafee3bd1e68b9b2a4ff637fc7fa7` | `79b963d6b286c2697998d99d4bfcf37eaf0cb04c2b02ec9ad6f3c7b61fd3d33f` |
| `VERIFY_20261224165903_email_reminder_switch.sql` | 2 | `3532b9828c75a57486d25b28206ee64c00878f38ebbfd68a41827c11baea90c0` | `eb2cb2f7746572b896c21e8cf65bc6075a1747c31b83716a583abe5f23748ac4` |
| `VERIFY_20261223014707_block_boundary_allows_closing.sql` | 2 | `b0c980fa1e439c6ccb04d090264e55ec45dd06efc193e369f23025446d33cab3` | `9c46d0517f4fc7763b0be3c54c09c2b006b6522441e84b48cc9b68a59806aba5` |
| `VERIFY_20261223014705_moderation_latin_word_start.sql` | 2 | `c7b5fdd7aed39023edf24c6c52215e0b36b20886dbb71ee0835a8eeca1ffbf5a` | `53187b830d84d58c319b4d6b82cf8bcca8ba57776da3b1757054cf33c105f585` |
| `VERIFY_20261222182610_listing_sold_without_buyer.sql` | 2 | `c2cd3f6a95749ff84681645dd36a25c45fe29d238bcccb66980e96b84d849e7d` | `194524e7221d907a1d7acb1e78e0755f2b8af01918a0f82b078ff370a1ac86e1` |
| `VERIFY_20261222180810_community_reply_survives_parent.sql` | 2 | `ff47cd6404973217b5d858dee8d132db42a6df26611bd79b850967d391048b47` | `e33a1e45c4ded6e5729e7fe06dc9e43e7367669269619cdf4b8ab5aad656f5d1` |
| `VERIFY_20261207155104_community_campus_manual.sql` | 3 | `2ef9161b8348bda5484bdd48772d119ef9b1ddbe192e038712b7b1c12a3356f8` | `f8c9f71c9fc8a9f93f8f89ee1b75ebe351898d670249641b9a0c4219a736e528` |
| `VERIFY_20261125004742_community_event_sync_cap.sql` | 3 | `9100124c52d6c9524b4a28ce24a9bf7b67f0dfc460f8e5f458fc2c4729b36f5d` | `f73ce24d57fc8fa638e82ef66de6efe21e163883afa0e51bbfcc95032851d1e7` |
| `VERIFY_reply_notice_switch.sql` | 19 | `5b07b7308f7c825273af387ad15749eac8fc98947730a4bbeb0d67e5e88caa82` | `201b50abd79e145736d32e2ff3682da2d61578f1fca129ef4c80208b5d8c6ebe` |

#### Before every run

- `COMMUNITY_SYNC_CAMPUS_EVENTS` is not set in any Vercel environment; otherwise stop.
- A ledger read by name must hold `20261216144317_community_public_content_invisible`, `20261222180810_community_reply_survives_parent`, `20261222182610_listing_sold_without_buyer`, `20261223014705_moderation_latin_word_start`, `20261223014707_block_boundary_allows_closing`, `20261223073549_write_retries_and_meetup_followups`, `20261223172050_post_translation_server_owned`, `20261223172052_write_limits_and_moderation` and `20261224165903_email_reminder_switch`; otherwise stop.
- `SELECT singleton, enabled FROM private.community_member_event_config;` returns exactly one row with singleton true and enabled true (if the switch is turned off again, change this line and step 3 before running this section); otherwise stop.
- `SELECT singleton, enabled FROM private.community_reply_notice_config;` returns exactly one row with singleton true and enabled true (if the switch is turned off again, change this line and step 11 before running this section); otherwise stop.

#### Application steps

| Step | Operation | File | Expected NOTICE |
|---:|---|---|---|
| 1 | PRECHECK | `PRECHECK_20261229171725_saved_search_ride_route.sql` | none |
| 2 | APPLY | `20261229171725_saved_search_ride_route.sql` | none |
| 3 | VERIFY | `VERIFY_20261229171725_saved_search_ride_route.sql` | `community_member_events_switch\|enabled=t` |
| 4 | VERIFY | `VERIFY_20261224165903_email_reminder_switch.sql` | `email_reminder_switch_verified` |
| 5 | VERIFY | `VERIFY_20261223014707_block_boundary_allows_closing.sql` | `block_boundary_allows_closing_verified` |
| 6 | VERIFY | `VERIFY_20261223014705_moderation_latin_word_start.sql` | `moderation_latin_word_start_verified` |
| 7 | VERIFY | `VERIFY_20261222182610_listing_sold_without_buyer.sql` | `listing_sold_without_buyer_verified` |
| 8 | VERIFY | `VERIFY_20261222180810_community_reply_survives_parent.sql` | `community_reply_survives_parent_verified` |
| 9 | VERIFY | `VERIFY_20261207155104_community_campus_manual.sql` | `community_campus_manual_verified` |
| 10 | VERIFY | `VERIFY_20261125004742_community_event_sync_cap.sql` | `community_event_sync_cap_verified` |
| 11 | VERIFY | `VERIFY_reply_notice_switch.sql` | `community_reply_notice_switch\|enabled=t` |

In this section the Expected NOTICE column is what each file raises, with each switch notice at the state this
section requires; a fresh psql replay prints both switches at their default, enabled=f, and the hosted endpoint
returns no NOTICE, so there each step is judged only by the rule at the top of this section.
The order is `20261229171725` (Q). After step 11 run the two switch reads above; each
must still return one row with enabled true. Topics whose translation gave up may then get
another try, one reviewed row at a time, as docs/admin/BACKGROUND_JOBS.md describes.
A run on a database goes from its starting
step through step 11. Steps 4-11 are part of the release, not an optional extra: a run that
stops after step 3 has not finished. Never run the two databases at the same time.
Step 2 replaces the bodies of `public.process_listing_notification_job(integer)` and
`private.enforce_public_write_payload_boundary()` in place; it changes no table, row, index, trigger or
policy, and no declaration, attribute or grant of a function. A saved search also reads the origin and the
destination of a ride, and on a ride the words for a ride count. The English text of a topic may be as long
as that of a reply: 8000 characters and 32000 bytes.

From step 2 on, `VERIFY_20261229171725_saved_search_ride_route.sql` carries every check of
`VERIFY_20261223172052_write_limits_and_moderation.sql` with the two body fingerprints Q replaces.
The member switch notice is retained. Wherever the Member events switch and Reply notice switch
sections below name VERIFY of N, run VERIFY of Q instead. The earlier files remain unchanged;
the first reported object changes in the following four files. These first errors are expected
diagnostic results, not release success gates:

- After `20261229171725`, VERIFY_20261223172052:
  `write_limits_and_moderation_function_body:private.enforce_public_write_payload_boundary():71a374b62c22e38b47394f8db7f4c86f`.
- After `20261229171725`, VERIFY_20261223172050:
  `write_retries_and_meetup_followups_function_body:public.process_listing_notification_job(integer):bb876fd95b7a0a0384ab18202a15e787`.
- After `20261229171725`, VERIFY_20261223073549:
  `write_retries_and_meetup_followups_function_body:public.process_listing_notification_job(integer):bb876fd95b7a0a0384ab18202a15e787`.
- After `20261229171725`, VERIFY_20261216144317:
  `community_public_content_invisible_function_body:private.enforce_public_write_payload_boundary():71a374b62c22e38b47394f8db7f4c86f`.

The two July ACL inventory diagnostics and the two frozen regression exceptions recorded in the
L section remain in force. In particular, `REGRESSION_20261114015420_restricted_account_writes.sql`
still has exactly the 30 `B14-post-i18n` cases described there; its other 3360 cases must pass.
The remaining frozen regression outcomes must stay the same before and after Q.
`REGRESSION_20261229171725_saved_search_ride_route.sql` writes rollback-only fixtures and is
for a disposable database only; it is not a step of this hosted sequence.

#### If a step fails

Stop at the first failure. Record the HTTP status and the first line of the error.
Do not edit the ledger, do not create, replace or drop a function or a trigger and do not grant or revoke
a privilege by hand, and read the ledger by name before sending any APPLY again.

| Failure | State of the database | Next |
|---|---|---|
| No answer to a PRECHECK, VERIFY or switch read | Not judged: there was no response, or the body was neither a result list nor a Postgres error, or the Postgres error was about the connection, the load, a timeout or a shutdown (SQLSTATE classes 08, 40, 53, 57 and 58, and 55P03 and XX000). That request changed nothing, and the ledger says whether Q is applied | Stop. Only with the release owner's approval, run again from the starting step the ledger gives. |
| PRECHECK fails | This run changed nothing; `saved_search_ride_route_precheck_already_applied` means Q was applied before this run, `saved_search_ride_route_precheck_drift` means a body Q replaces is not the one it was written against (for the write boundary the error goes on with `:private.enforce_public_write_payload_boundary():` and the md5 found), `saved_search_ride_route_precheck_missing_n` and `saved_search_ride_route_precheck_missing_o` mean N or O is not present as required, and `saved_search_ride_route_precheck_column` means the listing details column is not as required | Stop. Fix nothing on the database; the release owner reviews the error. |
| APPLY: committed | The ledger holds the stem | Continue at the VERIFY step: step 3. |
| APPLY: absent | The ledger does not hold the stem after repeated reads | Stop. Only with the release owner's approval, rerun from that migration's PRECHECK. |
| APPLY: unknown | No ledger read succeeded | Send nothing until a ledger read by name succeeds. |
| VERIFY of Q fails | Q is applied but not as reviewed | Stop. Follow Migration roll-forward. |
| Steps 4-11 or a switch read fail | Q is applied | Stop. Change no switch. Revise this section and its test first. |

A ledger read by name for `20261229171725_saved_search_ride_route` gives the starting step:

| Ledger holds | Start at step |
|---|---:|
| `20261229171725_saved_search_ride_route` absent | 1 |
| `20261229171725_saved_search_ride_route` | 3 |

Q adds no function, so `scripts/schema-drift-probe.mjs` lists nothing new for it; the probe does not
compare the replaced bodies, so only the ledger and VERIFY of Q show whether Q is applied in full.
Apply Q on both databases before merging Q; publish H5 under supervision after that merge.


### Everyday words release

after Q: the word list on staging, then a read-only comparison with production, then production, all before the merge

Run this sequence once on staging and then on production, after the Saved search ride route
release above has passed step 11 there. One run applies W alone. The release owner applies
the reviewed files. Remove only the lines listed below and apply through the ledger-aware
migrations endpoint under the full filename stem. Send each PRECHECK and VERIFY separately
through the Management API SQL endpoint as the database owner. Before sending either,
check that it contains `SET TRANSACTION READ ONLY`, ends in `ROLLBACK;` and has no `COMMIT;`.
A PRECHECK or VERIFY passes only on HTTP 200 or 201 with exactly the empty JSON array `[]`;
any other response or no response fails. An APPLY passes only on HTTP 200 or 201 followed
by a fresh ledger read holding its full filename stem.

Take fingerprints of functions, triggers, policies, indexes, columns and tables before step 1
on staging. After step 12 on staging and before step 1 on production, compare those fingerprints
with production, read its ledger by name and run each VERIFY of steps 4-12 once there.
Older differences recorded before staging are no mismatch. W turns off thirteen
lexicon words and twelve words with ordinary meanings, and adds 54 phrases with the category
and severity of their original word. The fingerprints leave these rows out, so before step 1
on staging also save, on both databases, the output of these two read-only queries:
`SELECT category, keyword, severity, active FROM public.moderation_keywords ORDER BY lower(keyword), category;`
and `SELECT noun, signals, active FROM public.moderation_intent_rules ORDER BY noun;`.
After step 12 on staging and before step 1 on production, run both again on both databases.
On staging only the active flag of those 25 rows and the 54 new rows may differ from its
saved output; production must equal its saved output.
Any other new difference or any failed step is a mismatch: stop and wait for the owner.

#### Migration bytes

| Migration file | File SHA-256 | BEGIN line | COMMIT line | Sent SQL SHA-256 |
|---|---|---:|---:|---|
| `20261230202314_everyday_words.sql` | `1decacd6a2d18e208e80dc890c3f8141e0b1a7ae7895399be9537dc508edb5aa` | 2 | 130 | `026fa29d9a36346eeb67a4ddd2191d7a44b3fdfd9a9dd73ae0b14fb5cccf4afb` |

#### SQL client directives

| PRECHECK or VERIFY file | Remove line | File SHA-256 | Sent SQL SHA-256 |
|---|---:|---|---|
| `PRECHECK_20261230202314_everyday_words.sql` | 2 | `7c58d0eb6adeb10da1d535b95d9fd41496012a9800b8e2837c7627bed91eba47` | `7aa743b9c74d002793ec50aef9024b72a0d20e692637208a1de81f0e5decaca3` |
| `VERIFY_20261230202314_everyday_words.sql` | 2 | `97eb517def712196eb2e906de2bef8a24f168e6dac6a2fd4e4906b12f0c860e6` | `04ca73c1e99c6a0f5b9814cdcda6ba6a1d1ff5b632c3ac08abc34da13b7cf8f5` |
| `VERIFY_20261229171725_saved_search_ride_route.sql` | 6 | `4745bf8b8cc8511e86f1fb17a2aa76843acdafee3bd1e68b9b2a4ff637fc7fa7` | `79b963d6b286c2697998d99d4bfcf37eaf0cb04c2b02ec9ad6f3c7b61fd3d33f` |
| `VERIFY_20261224165903_email_reminder_switch.sql` | 2 | `3532b9828c75a57486d25b28206ee64c00878f38ebbfd68a41827c11baea90c0` | `eb2cb2f7746572b896c21e8cf65bc6075a1747c31b83716a583abe5f23748ac4` |
| `VERIFY_20261223014707_block_boundary_allows_closing.sql` | 2 | `b0c980fa1e439c6ccb04d090264e55ec45dd06efc193e369f23025446d33cab3` | `9c46d0517f4fc7763b0be3c54c09c2b006b6522441e84b48cc9b68a59806aba5` |
| `VERIFY_20261223014705_moderation_latin_word_start.sql` | 2 | `c7b5fdd7aed39023edf24c6c52215e0b36b20886dbb71ee0835a8eeca1ffbf5a` | `53187b830d84d58c319b4d6b82cf8bcca8ba57776da3b1757054cf33c105f585` |
| `VERIFY_20261222182610_listing_sold_without_buyer.sql` | 2 | `c2cd3f6a95749ff84681645dd36a25c45fe29d238bcccb66980e96b84d849e7d` | `194524e7221d907a1d7acb1e78e0755f2b8af01918a0f82b078ff370a1ac86e1` |
| `VERIFY_20261222180810_community_reply_survives_parent.sql` | 2 | `ff47cd6404973217b5d858dee8d132db42a6df26611bd79b850967d391048b47` | `e33a1e45c4ded6e5729e7fe06dc9e43e7367669269619cdf4b8ab5aad656f5d1` |
| `VERIFY_20261207155104_community_campus_manual.sql` | 3 | `2ef9161b8348bda5484bdd48772d119ef9b1ddbe192e038712b7b1c12a3356f8` | `f8c9f71c9fc8a9f93f8f89ee1b75ebe351898d670249641b9a0c4219a736e528` |
| `VERIFY_20261125004742_community_event_sync_cap.sql` | 3 | `9100124c52d6c9524b4a28ce24a9bf7b67f0dfc460f8e5f458fc2c4729b36f5d` | `f73ce24d57fc8fa638e82ef66de6efe21e163883afa0e51bbfcc95032851d1e7` |
| `VERIFY_reply_notice_switch.sql` | 19 | `5b07b7308f7c825273af387ad15749eac8fc98947730a4bbeb0d67e5e88caa82` | `201b50abd79e145736d32e2ff3682da2d61578f1fca129ef4c80208b5d8c6ebe` |

#### Before every run

- `COMMUNITY_SYNC_CAMPUS_EVENTS` is not set in any Vercel environment; otherwise stop.
- A ledger read by name holds `20261229171725_saved_search_ride_route`, and the release owner holds the result that Q passed step 11 on this database; otherwise stop.
- `SELECT singleton, enabled FROM private.community_member_event_config;` returns exactly one row with singleton true and enabled true; otherwise stop.
- `SELECT singleton, enabled FROM private.community_reply_notice_config;` returns exactly one row with singleton true and enabled true; otherwise stop.

#### Application steps

| Step | Operation | File | Expected NOTICE |
|---:|---|---|---|
| 1 | PRECHECK | `PRECHECK_20261230202314_everyday_words.sql` | none |
| 2 | APPLY | `20261230202314_everyday_words.sql` | none |
| 3 | VERIFY | `VERIFY_20261230202314_everyday_words.sql` | `everyday_words_verified` |
| 4 | VERIFY | `VERIFY_20261229171725_saved_search_ride_route.sql` | `community_member_events_switch\|enabled=t` |
| 5 | VERIFY | `VERIFY_20261224165903_email_reminder_switch.sql` | `email_reminder_switch_verified` |
| 6 | VERIFY | `VERIFY_20261223014707_block_boundary_allows_closing.sql` | `block_boundary_allows_closing_verified` |
| 7 | VERIFY | `VERIFY_20261223014705_moderation_latin_word_start.sql` | `moderation_latin_word_start_verified` |
| 8 | VERIFY | `VERIFY_20261222182610_listing_sold_without_buyer.sql` | `listing_sold_without_buyer_verified` |
| 9 | VERIFY | `VERIFY_20261222180810_community_reply_survives_parent.sql` | `community_reply_survives_parent_verified` |
| 10 | VERIFY | `VERIFY_20261207155104_community_campus_manual.sql` | `community_campus_manual_verified` |
| 11 | VERIFY | `VERIFY_20261125004742_community_event_sync_cap.sql` | `community_event_sync_cap_verified` |
| 12 | VERIFY | `VERIFY_reply_notice_switch.sql` | `community_reply_notice_switch\|enabled=t` |

The order is `20261230202314` (W). Run through step 12, then repeat both switch reads above;
each still returns one row with enabled true. A run that stops after step 3 has not finished.
Never run both databases at once. The Expected NOTICE column describes psql; a fresh local
replay prints the switches at their default, enabled=f. The hosted endpoint returns no NOTICE,
so its response is judged by the rule above. The branch merges only after step 12 passes on
production, then receives its supervised H5 release.

W changes no function, trigger, policy or grant. Its 25 original rows are retained, inactive.
To restore the prior word list, a new migration uses one UPDATE to turn those old rows on
and one UPDATE to turn the new phrases off; follow Migration roll-forward. The switch sections keep VERIFY of Q. No earlier VERIFY is superseded.
The frozen diagnostic exceptions recorded in Q's section remain unchanged.

#### If a step fails

Stop at the first failure and record the HTTP status and first error line. Do not edit the ledger
or repair database objects by hand. Read the ledger by name before sending an APPLY again.

| Failure | State of the database | Next |
|---|---|---|
| No answer to a PRECHECK, VERIFY or switch read | Not judged: no response, an unrecognized response body, or a connection, load, timeout or shutdown error (SQLSTATE classes 08, 40, 53, 57 and 58, and 55P03 and XX000). That request changed nothing; the ledger says whether W is applied | Stop. Only with the release owner's approval, start again at the step given by the ledger. |
| PRECHECK fails | This run changed nothing; `everyday_words_precheck_missing_or_inactive` means a required row is missing or already inactive, including an already applied W; `everyday_words_precheck_existing_phrase` means a replacement phrase already exists | Stop. Fix nothing on the database; the release owner reviews the error. |
| APPLY: committed | The ledger holds the stem | Continue at step 3. |
| APPLY: absent | Repeated reads do not hold the stem | Stop. Only with the release owner's approval, start again at PRECHECK. |
| APPLY: unknown | No ledger read succeeded | Send nothing until a ledger read by name succeeds. |
| VERIFY of W fails | W is applied but not as reviewed | Stop. Follow Migration roll-forward. |
| Steps 4-12 or a switch read fail | W is applied | Stop. Change no switch. Revise this section and its test first. |

A ledger read by name for `20261230202314_everyday_words` gives the starting step:

| Ledger holds | Start at step |
|---|---:|
| `20261230202314_everyday_words` absent | 1 |
| `20261230202314_everyday_words` | 3 |

W adds no function. The schema probe does not compare keyword rows; its ledger entry and
VERIFY establish whether the word list is applied as reviewed.

### Undo sale and unarchive release

after W: three functions on staging, then a read-only comparison with production, then production, all before the merge

Run this sequence once on staging and then on production, after the Everyday words release
above has passed step 12 there. One run applies Y alone. The release owner applies the
reviewed files. Remove only the lines listed below and apply through the ledger-aware
migrations endpoint under the full filename stem. Send each PRECHECK and VERIFY separately
through the Management API SQL endpoint as the database owner, not through a read-only role:
VERIFY of Y calls the three new functions, which only `authenticated` may execute besides the
owner. Before sending either, check that it contains `SET TRANSACTION READ ONLY`, ends in
`ROLLBACK;` and has no `COMMIT;`. A PRECHECK or VERIFY passes only on HTTP 200 or 201 with
exactly the empty JSON array `[]`; any other response or no response fails. An APPLY passes
only on HTTP 200 or 201 followed by a fresh ledger read holding its full filename stem.

Take fingerprints of functions, triggers, policies, indexes, columns and tables before step 1
on staging. After step 12 on staging and before step 1 on production, compare those fingerprints
with production, read its ledger by name and run each VERIFY of steps 4-12 once there.
Older differences recorded before staging are no mismatch. Y adds three functions and rewords
the comment on `private.item_deals`; these are the only new differences. Any other new
difference or any failed step is a mismatch: stop and wait for the owner.

#### Migration bytes

| Migration file | File SHA-256 | BEGIN line | COMMIT line | Sent SQL SHA-256 |
|---|---|---:|---:|---|
| `20270101010000_undo_sale_and_unarchive.sql` | `642e79d87b1b10551827f7ad11c3579831b69bed5fd916382cc8905d2a5b1a64` | 5 | 258 | `2871c3258f5da6bb60fb9ccbbf93c5c3f0b3aff22ca17a20dc49b18d280a9b67` |

#### SQL client directives

| PRECHECK or VERIFY file | Remove line | File SHA-256 | Sent SQL SHA-256 |
|---|---:|---|---|
| `PRECHECK_20270101010000_undo_sale_and_unarchive.sql` | 2 | `88bcf3dac79b1cfd22f84299eda2b6d49e86693a43934ce8a29cca00642e787c` | `57afe53f7365f29e0fdc969d72b58a30b54ce42c6a5d4713e905746b562bdba6` |
| `VERIFY_20270101010000_undo_sale_and_unarchive.sql` | 2 | `1c79469c6bb5aab6a605c0c981f577c31a0bba57a847b67b2555f52cf838ad27` | `5cb1606d480196b707d7fadb374a9949d7770235c706e275e9cf4d88210c7f96` |
| `VERIFY_20261230202314_everyday_words.sql` | 2 | `97eb517def712196eb2e906de2bef8a24f168e6dac6a2fd4e4906b12f0c860e6` | `04ca73c1e99c6a0f5b9814cdcda6ba6a1d1ff5b632c3ac08abc34da13b7cf8f5` |
| `VERIFY_20261229171725_saved_search_ride_route.sql` | 6 | `4745bf8b8cc8511e86f1fb17a2aa76843acdafee3bd1e68b9b2a4ff637fc7fa7` | `79b963d6b286c2697998d99d4bfcf37eaf0cb04c2b02ec9ad6f3c7b61fd3d33f` |
| `VERIFY_20261224165903_email_reminder_switch.sql` | 2 | `3532b9828c75a57486d25b28206ee64c00878f38ebbfd68a41827c11baea90c0` | `eb2cb2f7746572b896c21e8cf65bc6075a1747c31b83716a583abe5f23748ac4` |
| `VERIFY_20261223014707_block_boundary_allows_closing.sql` | 2 | `b0c980fa1e439c6ccb04d090264e55ec45dd06efc193e369f23025446d33cab3` | `9c46d0517f4fc7763b0be3c54c09c2b006b6522441e84b48cc9b68a59806aba5` |
| `VERIFY_20261222182610_listing_sold_without_buyer.sql` | 2 | `c2cd3f6a95749ff84681645dd36a25c45fe29d238bcccb66980e96b84d849e7d` | `194524e7221d907a1d7acb1e78e0755f2b8af01918a0f82b078ff370a1ac86e1` |
| `VERIFY_20261222180810_community_reply_survives_parent.sql` | 2 | `ff47cd6404973217b5d858dee8d132db42a6df26611bd79b850967d391048b47` | `e33a1e45c4ded6e5729e7fe06dc9e43e7367669269619cdf4b8ab5aad656f5d1` |
| `VERIFY_20261207155104_community_campus_manual.sql` | 3 | `2ef9161b8348bda5484bdd48772d119ef9b1ddbe192e038712b7b1c12a3356f8` | `f8c9f71c9fc8a9f93f8f89ee1b75ebe351898d670249641b9a0c4219a736e528` |
| `VERIFY_20261125004742_community_event_sync_cap.sql` | 3 | `9100124c52d6c9524b4a28ce24a9bf7b67f0dfc460f8e5f458fc2c4729b36f5d` | `f73ce24d57fc8fa638e82ef66de6efe21e163883afa0e51bbfcc95032851d1e7` |
| `VERIFY_reply_notice_switch.sql` | 19 | `5b07b7308f7c825273af387ad15749eac8fc98947730a4bbeb0d67e5e88caa82` | `201b50abd79e145736d32e2ff3682da2d61578f1fca129ef4c80208b5d8c6ebe` |

#### Before every run

- `COMMUNITY_SYNC_CAMPUS_EVENTS` is not set in any Vercel environment; otherwise stop.
- A ledger read by name holds `20261230202314_everyday_words`, and the release owner holds the result that W passed step 12 on this database; otherwise stop.
- `SELECT singleton, enabled FROM private.community_member_event_config;` returns exactly one row with singleton true and enabled true; otherwise stop.
- `SELECT singleton, enabled FROM private.community_reply_notice_config;` returns exactly one row with singleton true and enabled true; otherwise stop.

#### Application steps

| Step | Operation | File | Expected NOTICE |
|---:|---|---|---|
| 1 | PRECHECK | `PRECHECK_20270101010000_undo_sale_and_unarchive.sql` | none |
| 2 | APPLY | `20270101010000_undo_sale_and_unarchive.sql` | none |
| 3 | VERIFY | `VERIFY_20270101010000_undo_sale_and_unarchive.sql` | `undo_sale_and_unarchive_verified` |
| 4 | VERIFY | `VERIFY_20261230202314_everyday_words.sql` | `everyday_words_verified` |
| 5 | VERIFY | `VERIFY_20261229171725_saved_search_ride_route.sql` | `community_member_events_switch\|enabled=t` |
| 6 | VERIFY | `VERIFY_20261224165903_email_reminder_switch.sql` | `email_reminder_switch_verified` |
| 7 | VERIFY | `VERIFY_20261223014707_block_boundary_allows_closing.sql` | `block_boundary_allows_closing_verified` |
| 8 | VERIFY | `VERIFY_20261222182610_listing_sold_without_buyer.sql` | `listing_sold_without_buyer_verified` |
| 9 | VERIFY | `VERIFY_20261222180810_community_reply_survives_parent.sql` | `community_reply_survives_parent_verified` |
| 10 | VERIFY | `VERIFY_20261207155104_community_campus_manual.sql` | `community_campus_manual_verified` |
| 11 | VERIFY | `VERIFY_20261125004742_community_event_sync_cap.sql` | `community_event_sync_cap_verified` |
| 12 | VERIFY | `VERIFY_reply_notice_switch.sql` | `community_reply_notice_switch\|enabled=t` |

The order is `20270101010000` (Y). Run through step 12, then repeat both switch reads above;
each still returns one row with enabled true. A run that stops after step 3 has not finished.
Never run both databases at once. The Expected NOTICE column describes psql; a fresh local
replay prints the switches at their default, enabled=f. The hosted endpoint returns no NOTICE,
so its response is judged by the rule above.

Y supersedes no earlier VERIFY. It reads and writes neither the word list nor the function that
checks it, so VERIFY of I is not one of its steps. The switch sections keep VERIFY of Q.
`REGRESSION_20270101010000_undo_sale_and_unarchive.sql` runs only in a local replay, inside a transaction that rolls back.

#### If a step fails

Stop at the first failure and record the HTTP status and first error line. Do not edit the ledger
or repair database objects by hand. Read the ledger by name before sending an APPLY again.

| Failure | State of the database | Next |
|---|---|---|
| No answer to a PRECHECK, VERIFY or switch read | Not judged: no response, an unrecognized response body, or a connection, load, timeout or shutdown error (SQLSTATE classes 08, 40, 53, 57 and 58, and 55P03 and XX000). That request changed nothing; the ledger says whether Y is applied | Stop. Only with the release owner's approval, start again at the step given by the ledger. |
| PRECHECK fails | This run changed nothing; `undo_sale_and_unarchive_precheck_already_applied` means Y was applied before this run; `undo_sale_and_unarchive_precheck_drift` means a function, column, grant or trigger that Y relies on differs from the reviewed one, and the rest of the line names it | Stop. Fix nothing on the database; the release owner reviews the error. |
| APPLY: committed | The ledger holds the stem | Continue at step 3. |
| APPLY: absent | Repeated reads do not hold the stem | Stop. Only with the release owner's approval, start again at PRECHECK. |
| APPLY: unknown | No ledger read succeeded | Send nothing until a ledger read by name succeeds. |
| VERIFY of Y fails | Y is applied but not as reviewed | Stop. Follow Migration roll-forward. |
| Steps 4-12 or a switch read fail | Y is applied | Stop. Change no switch. Revise this section and its test first. |

A ledger read by name for `20270101010000_undo_sale_and_unarchive` gives the starting step:

| Ledger holds | Start at step |
|---|---:|
| `20270101010000_undo_sale_and_unarchive` absent | 1 |
| `20270101010000_undo_sale_and_unarchive` | 3 |

Y adds `public.undoable_item_sale(uuid, uuid)`, `public.undo_item_sale(uuid, timestamptz, uuid)`
and `public.unarchive_conversation(uuid, uuid)`. It replaces no function, adds no table, column,
index, policy or trigger and writes no row. The website calls all three, so this change merges
only after step 12 has passed on staging and on production: while staging lacks them, main's CI
step `Verify staging has the RPCs this client calls` fails, and that holds back every H5 release.
The order is: staging, then production, then the merge, then a supervised H5 release. The website
from before the merge calls none of the three. The new one on a database without Y would offer no
undo while its sale dialogs already promise one for 48 hours, so it never goes first. Until step 2
has passed on a database, `scripts/schema-drift-probe.mjs` lists the three functions as missing
there; that is expected, not drift. To withdraw Y, release a website that calls none of them first
and then drop them in a new migration; follow Migration roll-forward.

### Topic editing release

after Y: the column and the function on staging, then a read-only comparison with production, then production, all before the merge; the topic page of the merged website reads the column

Run this sequence once on staging and then on production, after the Undo sale and
unarchive release above has passed step 12 there. One run applies T alone. The release owner applies
the reviewed files. Remove only the lines listed below and apply through the ledger-aware
migrations endpoint under the full filename stem. Send each PRECHECK and VERIFY separately
through the Management API SQL endpoint as the database owner. Before sending either,
check that it contains `SET TRANSACTION READ ONLY`, ends in `ROLLBACK;` and has no `COMMIT;`.
A PRECHECK or VERIFY passes only on HTTP 200 or 201 with exactly the empty JSON array `[]`;
any other response or no response fails. An APPLY passes only on HTTP 200 or 201 followed
by a fresh ledger read holding its full filename stem.

PRECHECK of T compares the bodies of seven functions an edit relies on:
`private.enforce_restricted_account_write()`, `private.enforce_public_write_payload_boundary()`,
`public.trg_moderate_posts()`, `translation_private.invalidate_post_english()`,
`translation_private.sync_public_content_job()`, `private.validate_post_topic()` and
`private.community_events_member_guard()`. No earlier file compares the third, the fourth and the
fifth. So before step 1 on staging, send the PRECHECK once to production as well; a body that
differs there stops the release before either database changes.

Take fingerprints of functions, triggers, policies, indexes, columns and tables before step 1
on staging. After step 12 on staging and before step 1 on production, compare those fingerprints
with production, read its ledger by name and run each VERIFY of steps 4-12 once there: they say
nothing of T and pass without it. Older differences recorded before staging are no mismatch.
T adds two: the column `public.posts.edited_at` and the function
`public.edit_my_topic(uuid, text, text, text, timestamptz, uuid)`. Any other new difference or
any failed step is a mismatch: stop and wait for the owner.

#### Migration bytes

| Migration file | File SHA-256 | BEGIN line | COMMIT line | Sent SQL SHA-256 |
|---|---|---:|---:|---|
| `20270101020000_edit_my_topic.sql` | `a107be0ae35ffafa3265ee63400700e9ef42b7a70645adc6efa59523d2914e15` | 3 | 159 | `230baba39cf4c918e868a70f3026feca587b7f3e85189a5ca5bcc7ea2ae6ec4d` |

#### SQL client directives

| PRECHECK or VERIFY file | Remove line | File SHA-256 | Sent SQL SHA-256 |
|---|---:|---|---|
| `PRECHECK_20270101020000_edit_my_topic.sql` | 2 | `77f2584b6643d01e531070b48428a265c60c0b6e3f3d63b51af55669a0b00306` | `846393915c6d87739707fb69fbc38008c0346123bb8f98edd861f76f69578898` |
| `VERIFY_20270101020000_edit_my_topic.sql` | 5 | `a8ed71b6a6d9dc9b1067c68b0a490f3a9b8be94248c8805628959550075a3f26` | `b0441d77f53fd0665f405aba13f47e1c1630022e53cfc282d80e8755b0e89acb` |
| `VERIFY_20270101010000_undo_sale_and_unarchive.sql` | 2 | `1c79469c6bb5aab6a605c0c981f577c31a0bba57a847b67b2555f52cf838ad27` | `5cb1606d480196b707d7fadb374a9949d7770235c706e275e9cf4d88210c7f96` |
| `VERIFY_20261230202314_everyday_words.sql` | 2 | `97eb517def712196eb2e906de2bef8a24f168e6dac6a2fd4e4906b12f0c860e6` | `04ca73c1e99c6a0f5b9814cdcda6ba6a1d1ff5b632c3ac08abc34da13b7cf8f5` |
| `VERIFY_20261224165903_email_reminder_switch.sql` | 2 | `3532b9828c75a57486d25b28206ee64c00878f38ebbfd68a41827c11baea90c0` | `eb2cb2f7746572b896c21e8cf65bc6075a1747c31b83716a583abe5f23748ac4` |
| `VERIFY_20261223014707_block_boundary_allows_closing.sql` | 2 | `b0c980fa1e439c6ccb04d090264e55ec45dd06efc193e369f23025446d33cab3` | `9c46d0517f4fc7763b0be3c54c09c2b006b6522441e84b48cc9b68a59806aba5` |
| `VERIFY_20261222182610_listing_sold_without_buyer.sql` | 2 | `c2cd3f6a95749ff84681645dd36a25c45fe29d238bcccb66980e96b84d849e7d` | `194524e7221d907a1d7acb1e78e0755f2b8af01918a0f82b078ff370a1ac86e1` |
| `VERIFY_20261222180810_community_reply_survives_parent.sql` | 2 | `ff47cd6404973217b5d858dee8d132db42a6df26611bd79b850967d391048b47` | `e33a1e45c4ded6e5729e7fe06dc9e43e7367669269619cdf4b8ab5aad656f5d1` |
| `VERIFY_20261207155104_community_campus_manual.sql` | 3 | `2ef9161b8348bda5484bdd48772d119ef9b1ddbe192e038712b7b1c12a3356f8` | `f8c9f71c9fc8a9f93f8f89ee1b75ebe351898d670249641b9a0c4219a736e528` |
| `VERIFY_20261125004742_community_event_sync_cap.sql` | 3 | `9100124c52d6c9524b4a28ce24a9bf7b67f0dfc460f8e5f458fc2c4729b36f5d` | `f73ce24d57fc8fa638e82ef66de6efe21e163883afa0e51bbfcc95032851d1e7` |
| `VERIFY_reply_notice_switch.sql` | 19 | `5b07b7308f7c825273af387ad15749eac8fc98947730a4bbeb0d67e5e88caa82` | `201b50abd79e145736d32e2ff3682da2d61578f1fca129ef4c80208b5d8c6ebe` |

#### Before every run

- `COMMUNITY_SYNC_CAMPUS_EVENTS` is not set in any Vercel environment; otherwise stop.
- A ledger read by name holds `20270101010000_undo_sale_and_unarchive`, and the release owner holds the result that Y passed step 12 on this database; otherwise stop.
- `SELECT singleton, enabled FROM private.community_member_event_config;` returns exactly one row with singleton true and enabled true; otherwise stop.
- `SELECT singleton, enabled FROM private.community_reply_notice_config;` returns exactly one row with singleton true and enabled true; otherwise stop.

#### Application steps

| Step | Operation | File | Expected NOTICE |
|---:|---|---|---|
| 1 | PRECHECK | `PRECHECK_20270101020000_edit_my_topic.sql` | none |
| 2 | APPLY | `20270101020000_edit_my_topic.sql` | none |
| 3 | VERIFY | `VERIFY_20270101020000_edit_my_topic.sql` | `community_member_events_switch\|enabled=t` |
| 4 | VERIFY | `VERIFY_20270101010000_undo_sale_and_unarchive.sql` | `undo_sale_and_unarchive_verified` |
| 5 | VERIFY | `VERIFY_20261230202314_everyday_words.sql` | `everyday_words_verified` |
| 6 | VERIFY | `VERIFY_20261224165903_email_reminder_switch.sql` | `email_reminder_switch_verified` |
| 7 | VERIFY | `VERIFY_20261223014707_block_boundary_allows_closing.sql` | `block_boundary_allows_closing_verified` |
| 8 | VERIFY | `VERIFY_20261222182610_listing_sold_without_buyer.sql` | `listing_sold_without_buyer_verified` |
| 9 | VERIFY | `VERIFY_20261222180810_community_reply_survives_parent.sql` | `community_reply_survives_parent_verified` |
| 10 | VERIFY | `VERIFY_20261207155104_community_campus_manual.sql` | `community_campus_manual_verified` |
| 11 | VERIFY | `VERIFY_20261125004742_community_event_sync_cap.sql` | `community_event_sync_cap_verified` |
| 12 | VERIFY | `VERIFY_reply_notice_switch.sql` | `community_reply_notice_switch\|enabled=t` |

The order is `20270101020000` (T). Run through step 12, then repeat both switch reads above;
each still returns one row with enabled true. A run that stops after step 3 has not finished.
Never run both databases at once. The Expected NOTICE column describes psql; a fresh local
replay prints the switches at their default, enabled=f. The hosted endpoint returns no NOTICE,
so its response is judged by the rule above.

Step 2 waits at most five seconds for the short lock the new column needs on `public.posts`; when it
does not get the lock it changes nothing. The column has no default and no row is written, so a topic
reads as not edited until its author edits it. Visitors and members read the column; only
`public.edit_my_topic` writes it. That function acts for the caller's own topic, and only
authenticated callers can execute it. T changes no existing function, trigger, policy, index or grant.

The website before T names its columns and does not call the function, so it runs on a database that
holds T. The topic page after T reads the column, so on a database without T no topic would open.
The branch therefore merges only after step 12 passes on production, then receives its supervised
H5 release. `scripts/verify-public-read-schema.mjs` reads the column too and fails until the
database it asks holds T.

From step 2 on, `VERIFY_20270101020000_edit_my_topic.sql` carries every check of
`VERIFY_20261229171725_saved_search_ride_route.sql`, with the new column in the two lists of what
visitors and members read of a topic. The member switch notice is retained. Wherever the Member
events switch and Reply notice switch sections below name VERIFY of Q, run VERIFY of T instead.
The earlier file remains unchanged and stops at the first of the two lists. The two July ACL
inventories count the column once for each of the two roles. These first errors are expected
diagnostic results, not release success gates:

- After `20270101020000`, VERIFY_20261229171725_saved_search_ride_route.sql:
  `community_member_events_column_privileges:public.posts:anon:SELECT:answered_at,category,comment_count,content,content_i18n,created_at,edited_at,id,image_dimensions,images,is_featured,is_official,is_pinned,last_activity_at,like_count,locked_at,region,source_lang,status,title,updated_at,user_id`.
- After `20270101020000`, VERIFY_20260718_reconcile_app_table_acl_boundaries.sql:
  `verify_failed: column ACL mismatch count 39`.
- After `20270101020000`, VERIFY_20260719151729_reconcile_plaza_base_table_acl.sql:
  `verify_failed: Plaza column ACL mismatch count 20`.

The other frozen diagnostic exceptions recorded in the sections of Q and L remain unchanged.
`REGRESSION_20270101020000_edit_my_topic.sql` writes rollback-only fixtures and is for a
disposable database only; it is not a step of this hosted sequence.

To switch editing off again, a new migration takes EXECUTE on the function back from
`authenticated`; the column stays, because the topic page reads it. Follow Migration roll-forward.

#### If a step fails

Stop at the first failure and record the HTTP status and first error line. Do not edit the ledger
or repair database objects by hand. Read the ledger by name before sending an APPLY again.

| Failure | State of the database | Next |
|---|---|---|
| No answer to a PRECHECK, VERIFY or switch read | Not judged: no response, an unrecognized response body, or a connection, load, timeout or shutdown error (SQLSTATE classes 08, 40, 53, 57 and 58, and 55P03 and XX000). That request changed nothing; the ledger says whether T is applied | Stop. Only with the release owner's approval, start again at the step given by the ledger. |
| PRECHECK fails | This run changed nothing; `edit_my_topic_precheck_already_applied` means the column or the function is already there; `edit_my_topic_precheck_function_body` means a function an edit relies on is not the one T was written against, and the error goes on with its name and the md5 found | Stop. Fix nothing on the database; the release owner reviews the error. |
| APPLY: committed | The ledger holds the stem | Continue at step 3. |
| APPLY: absent | Repeated reads do not hold the stem | Stop. Only with the release owner's approval, start again at PRECHECK. |
| APPLY: unknown | No ledger read succeeded | Send nothing until a ledger read by name succeeds. |
| VERIFY of T fails | T is applied but not as reviewed | Stop. Follow Migration roll-forward. |
| Steps 4-12 or a switch read fail | T is applied | Stop. Change no switch. Revise this section and its test first. |

A ledger read by name for `20270101020000_edit_my_topic` gives the starting step:

| Ledger holds | Start at step |
|---|---:|
| `20270101020000_edit_my_topic` absent | 1 |
| `20270101020000_edit_my_topic` | 3 |

Until step 2 has passed on a database, `scripts/schema-drift-probe.mjs` lists
`public.edit_my_topic` as missing there. The probe does not compare columns or grants; the
ledger and VERIFY of T show whether T is applied as reviewed.

### Everyday phrases release

after T: the word list and its check on staging, then a read-only comparison with production, then production, all before the merge

Run this sequence once on staging and then on production, after the Topic editing release
above has passed step 12 there. One run applies X alone. The release owner applies the
reviewed files. Remove only the lines listed below and apply through the ledger-aware
migrations endpoint under the full filename stem. Send each PRECHECK and VERIFY separately
through the Management API SQL endpoint as the database owner. Before sending either,
check that it contains `SET TRANSACTION READ ONLY`, ends in `ROLLBACK;` and has no `COMMIT;`.
A PRECHECK or VERIFY passes only on HTTP 200 or 201 with exactly the empty JSON array `[]`;
any other response or no response fails. An APPLY passes only on HTTP 200 or 201 followed
by a fresh ledger read holding its full filename stem.

X adds the column `ordinary_pattern` to `public.moderation_keywords` and one condition to
`public.content_moderation_check(text)`, gives listed words the pattern of their ordinary
surroundings, switches off the few that stand beside anything in everyday text, and adds rows:
longer refused phrases that share their beginning or end with an ordinary surrounding. Every
added row holds a word the list refused before, so no text accepted before X is refused after
it. X deletes no row.

ALTER TABLE needs the keyword table to itself. Posting, messages and comments wait while X
waits for the lock, at most five seconds, and from the lock to the commit. Apply X when no
long transaction is open. After a lock timeout, do not repeat the step at once: the failure
table below applies, and the transaction that held the table has to end first.

Take fingerprints of functions, triggers, policies, indexes, columns and tables before step 1
on staging. After step 13 on staging and before step 1 on production, compare those fingerprints
with production, read its ledger by name and run each VERIFY of steps 4-13 once there.
Older differences recorded before staging are no mismatch. The function and the column above are
the only new differences. The fingerprints leave the rows out, so before step 1 on staging
also save, on both databases, the output of this read-only query:
`SELECT category, keyword, severity, active FROM public.moderation_keywords ORDER BY lower(keyword), category;`.
After step 13 on staging and before step 1 on production, run it again on both databases.
On staging only rows named in X may differ from its saved output; production must equal its
saved output. After step 13 on production, run it there once more: only rows named in X may
differ from its saved output. Any other new difference or any failed step is a mismatch: stop
and wait for the owner.

#### Migration bytes

| Migration file | File SHA-256 | BEGIN line | COMMIT line | Sent SQL SHA-256 |
|---|---|---:|---:|---|
| `20270101030000_everyday_phrases.sql` | `6af47c2174680df437fc2baf944d1172be9ba503fe942dc17fe27ffa4d2903e2` | 8 | 839 | `7e4b9e4e566b26ddadf27a028e73a947d850fd7f77750467fd9c53668baab946` |

#### SQL client directives

| PRECHECK or VERIFY file | Remove line | File SHA-256 | Sent SQL SHA-256 |
|---|---:|---|---|
| `PRECHECK_20270101030000_everyday_phrases.sql` | 2 | `e33c5775856f5bdc852815eda0f2d94a2b6f5456cf8afbab01ece3a558d435ef` | `e9e14093a7cdb8091976b8190e95629b563a4c1e5030b9f7c50024b08ced2ad4` |
| `VERIFY_20270101030000_everyday_phrases.sql` | 2 | `2423d3706bbfcd6a9dbb437c13374e07f68b458175c4c3a899838dde034bc951` | `e08e0c467a2ff5dc66fb344268f672d831f5c3deae9080f030a36ce6490fe5ad` |
| `VERIFY_20270101020000_edit_my_topic.sql` | 5 | `a8ed71b6a6d9dc9b1067c68b0a490f3a9b8be94248c8805628959550075a3f26` | `b0441d77f53fd0665f405aba13f47e1c1630022e53cfc282d80e8755b0e89acb` |
| `VERIFY_20270101010000_undo_sale_and_unarchive.sql` | 2 | `1c79469c6bb5aab6a605c0c981f577c31a0bba57a847b67b2555f52cf838ad27` | `5cb1606d480196b707d7fadb374a9949d7770235c706e275e9cf4d88210c7f96` |
| `VERIFY_20261230202314_everyday_words.sql` | 2 | `97eb517def712196eb2e906de2bef8a24f168e6dac6a2fd4e4906b12f0c860e6` | `04ca73c1e99c6a0f5b9814cdcda6ba6a1d1ff5b632c3ac08abc34da13b7cf8f5` |
| `VERIFY_20261224165903_email_reminder_switch.sql` | 2 | `3532b9828c75a57486d25b28206ee64c00878f38ebbfd68a41827c11baea90c0` | `eb2cb2f7746572b896c21e8cf65bc6075a1747c31b83716a583abe5f23748ac4` |
| `VERIFY_20261223014707_block_boundary_allows_closing.sql` | 2 | `b0c980fa1e439c6ccb04d090264e55ec45dd06efc193e369f23025446d33cab3` | `9c46d0517f4fc7763b0be3c54c09c2b006b6522441e84b48cc9b68a59806aba5` |
| `VERIFY_20261222182610_listing_sold_without_buyer.sql` | 2 | `c2cd3f6a95749ff84681645dd36a25c45fe29d238bcccb66980e96b84d849e7d` | `194524e7221d907a1d7acb1e78e0755f2b8af01918a0f82b078ff370a1ac86e1` |
| `VERIFY_20261222180810_community_reply_survives_parent.sql` | 2 | `ff47cd6404973217b5d858dee8d132db42a6df26611bd79b850967d391048b47` | `e33a1e45c4ded6e5729e7fe06dc9e43e7367669269619cdf4b8ab5aad656f5d1` |
| `VERIFY_20261207155104_community_campus_manual.sql` | 3 | `2ef9161b8348bda5484bdd48772d119ef9b1ddbe192e038712b7b1c12a3356f8` | `f8c9f71c9fc8a9f93f8f89ee1b75ebe351898d670249641b9a0c4219a736e528` |
| `VERIFY_20261125004742_community_event_sync_cap.sql` | 3 | `9100124c52d6c9524b4a28ce24a9bf7b67f0dfc460f8e5f458fc2c4729b36f5d` | `f73ce24d57fc8fa638e82ef66de6efe21e163883afa0e51bbfcc95032851d1e7` |
| `VERIFY_reply_notice_switch.sql` | 19 | `5b07b7308f7c825273af387ad15749eac8fc98947730a4bbeb0d67e5e88caa82` | `201b50abd79e145736d32e2ff3682da2d61578f1fca129ef4c80208b5d8c6ebe` |

#### Before every run

- `COMMUNITY_SYNC_CAMPUS_EVENTS` is not set in any Vercel environment; otherwise stop.
- A ledger read by name holds `20270101020000_edit_my_topic`, and the release owner holds the result that T passed step 12 on this database; otherwise stop.
- `SELECT singleton, enabled FROM private.community_member_event_config;` returns exactly one row with singleton true and enabled true; otherwise stop.
- `SELECT singleton, enabled FROM private.community_reply_notice_config;` returns exactly one row with singleton true and enabled true; otherwise stop.

#### Application steps

| Step | Operation | File | Expected NOTICE |
|---:|---|---|---|
| 1 | PRECHECK | `PRECHECK_20270101030000_everyday_phrases.sql` | none |
| 2 | APPLY | `20270101030000_everyday_phrases.sql` | none |
| 3 | VERIFY | `VERIFY_20270101030000_everyday_phrases.sql` | `everyday_phrases_verified` |
| 4 | VERIFY | `VERIFY_20270101020000_edit_my_topic.sql` | `community_member_events_switch\|enabled=t` |
| 5 | VERIFY | `VERIFY_20270101010000_undo_sale_and_unarchive.sql` | `undo_sale_and_unarchive_verified` |
| 6 | VERIFY | `VERIFY_20261230202314_everyday_words.sql` | `everyday_words_verified` |
| 7 | VERIFY | `VERIFY_20261224165903_email_reminder_switch.sql` | `email_reminder_switch_verified` |
| 8 | VERIFY | `VERIFY_20261223014707_block_boundary_allows_closing.sql` | `block_boundary_allows_closing_verified` |
| 9 | VERIFY | `VERIFY_20261222182610_listing_sold_without_buyer.sql` | `listing_sold_without_buyer_verified` |
| 10 | VERIFY | `VERIFY_20261222180810_community_reply_survives_parent.sql` | `community_reply_survives_parent_verified` |
| 11 | VERIFY | `VERIFY_20261207155104_community_campus_manual.sql` | `community_campus_manual_verified` |
| 12 | VERIFY | `VERIFY_20261125004742_community_event_sync_cap.sql` | `community_event_sync_cap_verified` |
| 13 | VERIFY | `VERIFY_reply_notice_switch.sql` | `community_reply_notice_switch\|enabled=t` |

The order is `20270101030000` (X). Run through step 13, then repeat both switch reads above;
each still returns one row with enabled true. A run that stops after step 3 has not finished.
Never run both databases at once. The Expected NOTICE column describes psql; a fresh local
replay prints the switches at their default, enabled=f. The hosted endpoint returns no NOTICE,
so its response is judged by the rule above. The branch merges only after step 13 passes on
production, then receives its supervised H5 release.

X replaces the function that VERIFY of I pins, so that file no longer belongs to the checks.
Its exact first error once X is applied:

- After `20270101030000`, VERIFY_20261223014705:
  `moderation_latin_word_start_function_body:public.content_moderation_check(text):2745c58f7edb1f13b8f81ae2c22c3b9a`.

`REGRESSION_20270101030000_everyday_phrases.sql` runs only in a local replay, inside a transaction that rolls back.
To restore the prior word list, a new migration clears `ordinary_pattern`, turns the old rows on
and the new rows off; follow Migration roll-forward. The function then answers as before X.
The switch sections keep VERIFY of T. VERIFY of Q is not one of the steps: it stops by design after T,
and VERIFY of T carries its checks.

#### If a step fails

Stop at the first failure and record the HTTP status and first error line. Do not edit the ledger
or repair database objects by hand. Read the ledger by name before sending an APPLY again.

| Failure | State of the database | Next |
|---|---|---|
| No answer to a PRECHECK, VERIFY or switch read | Not judged: no response, an unrecognized response body, or a connection, load, timeout or shutdown error (SQLSTATE classes 08, 40, 53, 57 and 58, and 55P03 and XX000). That request changed nothing; the ledger says whether X is applied | Stop. Only with the release owner's approval, start again at the step given by the ledger. |
| PRECHECK fails | This run changed nothing; `everyday_phrases_precheck_body` means a function differs from the reviewed one, including an already applied X; `everyday_phrases_precheck_columns` means the keyword table has other columns; `everyday_phrases_precheck_missing_or_inactive` means a required row is missing or already inactive; `everyday_phrases_precheck_severity` means a required row has another severity than the reviewed one; `everyday_phrases_precheck_existing_phrase` means a new row already exists | Stop. Fix nothing on the database; the release owner reviews the error. |
| APPLY: committed | The ledger holds the stem | Continue at step 3. |
| APPLY: absent | Repeated reads do not hold the stem | Stop. Only with the release owner's approval, start again at PRECHECK. |
| APPLY: unknown | No ledger read succeeded | Send nothing until a ledger read by name succeeds. |
| VERIFY of X fails | X is applied but not as reviewed | Stop. Follow Migration roll-forward. |
| Steps 4-13 or a switch read fail | X is applied | Stop. Change no switch. Revise this section and its test first. |

A ledger read by name for `20270101030000_everyday_phrases` gives the starting step:

| Ledger holds | Start at step |
|---|---:|
| `20270101030000_everyday_phrases` absent | 1 |
| `20270101030000_everyday_phrases` | 3 |

X adds no function, so the schema probe lists nothing new for it; the ledger and VERIFY of X
show whether X is applied as reviewed.

## Reply notice switch

> When: migration `20261120100354_community_watch_save_activity` has been
> applied, the community P3 release has reached users, and the Community campus
> checks release has passed step 9 on both databases. Staging and production are
> switched separately.

The migration adds two in-app notices: `comment_reply:<post id>` (somebody
answered your reply) and `followed_post_reply:<post id>` (a new reply in a topic
you watch). A client from before P3 does not know either key and shows it as it
is stored, and the digest job from before P3 would mail it. So the migration
ships them **switched off**: `private.community_reply_notice_config` holds one
row with `enabled = false`, and `private.notify_topic_reply()` writes nothing
while it is off. The notice a topic's author has always had (`post_comment`) is
not behind the switch.

Turning the switch on is a write to a hosted database. The release owner does
it, or somebody the release owner approves by name for this step. Nobody else,
and no script.

**Before turning it on, all of these hold for the database in question:**

1. Which files this step runs depends on whether
   `20261120122054_community_events` has been applied to that database.
   - Not applied yet:
     `supabase/_ops/VERIFY_20261120100354_community_watch_save_activity.sql`
     passes. Its notice line reads `community_reply_notice_switch|enabled=f`.
   - Already applied: the P3 file stops with an error there, by design (the
     events migration replaces functions and vocabularies it pins, and its
     pins are not changed for that). Before `20261122035253` is applied,
     run `supabase/_ops/VERIFY_20261120122054_community_events.sql`, then
     `supabase/_ops/VERIFY_reply_notice_switch.sql`; both must pass.
     After `20261122035253`, run
     `supabase/_ops/VERIFY_20261122035253_community_member_events.sql`, then
     `supabase/_ops/VERIFY_reply_notice_switch.sql`. If A (`20261123201501`)
     is applied and B is not, first pass
     `supabase/_ops/VERIFY_20261123201501_community_event_sync.sql`, then run
     those two checks in the same order. If A and B are both applied, first
     pass `supabase/_ops/VERIFY_20261125004742_community_event_sync_cap.sql`
     instead (`VERIFY_20261123201501_community_event_sync.sql` stops by design
     after B), then run those two checks in the same order, as listed in
     Community P4 above. Once C and D are applied (condition 4), first pass
     VERIFY_20261207155104_community_campus_manual.sql, then
     VERIFY_20261125004742_community_event_sync_cap.sql (VERIFY_20261127175345
     stops by design after D), then run those two checks in the same order, as
     in steps 6-9 of the Community campus checks release.
     Before the reply switch is first turned on, the member and reply switch notices
     must both read `enabled=f`; the reply notice is
     `community_reply_notice_switch|enabled=f`. On a database where
     `20261216021530_community_member_invisible` is applied, run
     `supabase/_ops/VERIFY_20261216021530_community_member_invisible.sql` wherever a
     chain above names `VERIFY_20261122035253_community_member_events.sql`; the older
     file stops by design after E.
     On a database where `20261223073549_write_retries_and_meetup_followups` is applied, run
     `supabase/_ops/VERIFY_20261223073549_write_retries_and_meetup_followups.sql` wherever this
     section names `VERIFY_20261216021530_community_member_invisible.sql`: that file stops by
     design after K, and the file of K carries its checks on and prints the same member switch line.
     On a database where `20261223172050_post_translation_server_owned` is applied, run
     `supabase/_ops/VERIFY_20261223172050_post_translation_server_owned.sql` instead of
     `VERIFY_20261223073549_write_retries_and_meetup_followups.sql`: that file stops by design
     after L, and the file of L carries its checks on and prints the same member switch line.
     On a database where `20261223172052_write_limits_and_moderation` is applied, run
     `supabase/_ops/VERIFY_20261223172052_write_limits_and_moderation.sql` instead of
     `VERIFY_20261223172050_post_translation_server_owned.sql`: N carries those checks on
     with its function bodies and prints the same member switch line.
     On a database where `20261229171725_saved_search_ride_route` is applied, run
     `supabase/_ops/VERIFY_20261229171725_saved_search_ride_route.sql` instead of
     `VERIFY_20261223172052_write_limits_and_moderation.sql`: Q carries those checks on
     with its function bodies and prints the same member switch line.
     On a database where `20270101020000_edit_my_topic` is applied, run
     `supabase/_ops/VERIFY_20270101020000_edit_my_topic.sql` instead of
     `VERIFY_20261229171725_saved_search_ride_route.sql`: that file stops by design after T,
     and the file of T carries its checks on and prints the same member switch line.
2. The H5 deployment that reads this database is the P3 release or later. The
   same deployment carries `api/notification-digest.js`, which keeps both keys
   out of the digest mail.
3. No Mini Program version, release or trial, is in users' hands: the release owner
   confirmed this on 2026-12-11 (DECISIONS D-63). Before a Mini Program version reaches
   users, decide again how versions from before P3 are handled: an older version shows
   the raw key for every notice written after the switch is on.
4. The Community campus checks release has passed step 9 on both databases.

**Turn it on** (SQL editor of the target project, as `postgres`):

```sql
-- Before: one row, off.
SELECT singleton, enabled FROM private.community_reply_notice_config;

UPDATE private.community_reply_notice_config
   SET enabled = true
 WHERE singleton
RETURNING enabled;          -- one row: true
```

**Check it:**

```sql
-- One row, on.
SELECT count(*) AS switch_rows, bool_and(enabled) AS enabled
  FROM private.community_reply_notice_config;

-- Still closed to every API role (all three false).
SELECT has_table_privilege('anon', 'private.community_reply_notice_config', 'SELECT') AS anon_reads,
       has_table_privilege('authenticated', 'private.community_reply_notice_config', 'SELECT') AS member_reads,
       has_table_privilege('service_role', 'private.community_reply_notice_config', 'UPDATE') AS service_writes;

-- No column grants to anyone except the table owner (0).
SELECT count(*) AS non_owner_column_grants
  FROM pg_catalog.pg_attribute AS a
  JOIN pg_catalog.pg_class AS c ON c.oid = a.attrelid
  CROSS JOIN LATERAL pg_catalog.aclexplode(a.attacl) AS entry
 WHERE a.attrelid = 'private.community_reply_notice_config'::pg_catalog.regclass
   AND a.attnum > 0 AND NOT a.attisdropped AND entry.grantee <> c.relowner;

-- No API role has any column privilege (all three false).
SELECT role_name,
       pg_catalog.has_any_column_privilege(role_name, 'private.community_reply_notice_config', 'SELECT,INSERT,UPDATE,REFERENCES') AS any_column_privilege
  FROM pg_catalog.unnest(ARRAY['anon', 'authenticated', 'service_role']) AS api(role_name);

-- After the next digest run: none of the new notices was mailed (0).
SELECT count(*)
  FROM public.notifications
 WHERE (body LIKE 'comment_reply:%' OR body LIKE 'followed_post_reply:%')
   AND emailed_at IS NOT NULL;
```

Then, in the app, with accounts made for testing: one posts a topic, a second
watches it, a third replies. The second account's notification list shows one
line that names the topic. A line that reads `followed_post_reply:` followed by
an id means the client in front of you is from before P3: turn the switch off.

Record the time for each database where the release is tracked.
`supabase/_ops/VERIFY_20261120100354_community_watch_save_activity.sql` can be
run again afterwards if 20261120122054 is not applied; otherwise use
`supabase/_ops/VERIFY_reply_notice_switch.sql`. Both report the switch and do
not judge it.

**If it goes wrong**, turn it off. New replies stop producing the two notices at
once; rows already written stay where they are.

```sql
UPDATE private.community_reply_notice_config
   SET enabled = false
 WHERE singleton
RETURNING enabled;          -- one row: false
```

## CAACI events sync

The sync switch is `COMMUNITY_SYNC_CAACI_EVENTS`. Only the exact value `1`
enables it. Eric sets or removes it in Vercel's **Production** environment,
never Preview or Development: non-production cron handling is not a switch.

Before enabling it, all migrations in **Community P4** above have been
applied and their required VERIFY checks have passed. P4.3 must be released,
and the authorized workstation GET must return 200 JSON. The repository
implements `node scripts/sync-community-events.mjs --dry-run --source caaci`
and tests it only with an injected fetch; the first real dry-run is one
authorized workstation GET after P4.3 is released.

In the Vercel project environment variables, set the value to `1` for
Production only, or remove it to disable synchronization. Either change needs
one new production deployment before it affects the running worker. Deploy it
through the supervised release procedure in `docs/SUPERVISED_RELEASE.md`;
changing the environment variable
alone does not update an existing deployment. Do not enable before the
migration checks: a failed claim cannot record sync state and may report to
Sentry on every cron tick.

To stop new claims immediately without waiting for a deployment, the release
owner runs this in the target database SQL editor as `postgres`:

```sql
INSERT INTO public.community_event_sync_state (source, last_attempt_at)
VALUES ('caaci', 'infinity')
ON CONFLICT (source) DO UPDATE SET last_attempt_at = 'infinity';
```

This also works before the first sync has created a state row. Claim uses a
strict interval comparison and finish never updates `last_attempt_at`, so
new claims remain false. To allow claims again:

```sql
UPDATE public.community_event_sync_state
   SET last_attempt_at = NULL
 WHERE source = 'caaci';
```

Inspect the state and the worker response after enabling:

```sql
SELECT source, last_attempt_at, last_success_at, last_outcome, last_error_code
  FROM public.community_event_sync_state
 WHERE source = 'caaci';
```

**Reading last_error_code**

| code | first action |
|---|---|
| `http_*`, `timeout`, `too_large`, `upstream_redirect`, `bad_json`, `schema_mismatch`, `unexpected_private_fields` | Check the CAACI site, feed or edge response. |
| `apply_*` | Check Supabase. `apply_http_400` usually means invalid RPC arguments or data; `apply_http_404` usually means the reviewed migration or RPC schema is missing. |
| `claim_failed` | Seen only in Sentry; the worker response carries the outcome (`community_events_sync: failed`) but no code. Like `deadline`, it is not written to sync_state, so last_outcome and last_error_code in the SELECT above still show the last run that reached finish (last_attempt_at may already show this attempt). Check the reviewed migrations and their VERIFY results. |
| `deadline` | Check Sentry; this code is not written to sync_state. |
| `rows_rejected` | Individual rows were rejected by constraints or moderation. |
| `empty_snapshot` | CAACI returned a complete but empty snapshot. Open caaciorg.com/events in a browser; if events are present there, the feed is wrong. Immediately use the infinity stop above to freeze the current state. |

`apply_failed` also covers a projection error raised before the call and a
request that never reached Supabase (a network, DNS or TLS failure). For an
`apply_failed` with no matching apply request in the Supabase logs, a
`[community-events-sync] finish not recorded` or
`[background-jobs] worker incomplete` line in that run's Vercel function logs
points to a connection problem. With neither line the logs cannot tell the two
apart, because the apply failure itself is not logged and Sentry carries only
outcome, code and rejected.

The infinity stop prevents further absence counting; a row missed only once
remains visible. After the feed recovers, restore last_attempt_at to NULL with
the statement above; returning rows recover automatically.

The response's `community_events_sync` is `not_due` when no claim was
acquired, or `skipped_budget` when cleanup time took priority. Applied
snapshots finish as `ok` or `partial`; errors use `failed`. A failed,
partial or rejected-row outcome reports the fixed Sentry message
`community events sync needs attention`, containing only outcome, code and
rejected count. With the switch off, existing CAACI rows are neither refreshed
nor counted absent: disabling does not remove stored events.

## Campus events checks

There are no scheduled requests to calendars.illinois.edu (D-33, decided
2026-11-28 after the robots.txt check). A moderator opens the admin activity
view, pastes an event link from the campus calendar list and selects Preview.
Preview requests that one event's ICS once; Import uses the signed preview
and makes no further school request. Each row's Refresh requests its ICS once.
A row can be refreshed at most once a minute. Each administrator has a limit
of 20 campus operations an hour, and the whole site has a limit of 60 an hour.
If the limit store is unavailable, the action is refused before a school request.

Confirm the Community campus checks release and the supervised deployment
before using these actions. Do not set COMMUNITY_SYNC_CAMPUS_EVENTS: it is
not an enablement path for campus events.

Import only events open to the public, such as talks and workshops; do not import academic-calendar dates, holidays, deadlines or advising queues (D-33).
Do not put a campus event, or the discussion topic of one, in a banner, and do not pin or feature that topic (D-33).

A 404 only records missing_since; it does not withdraw the event. The
2026-11-28 requests could not distinguish a removed event from a wrong link.
The moderator opens the original page, checks it, and uses hide_event when
it should be taken down. An existing hidden row stays hidden after a refresh.

| code | meaning | first action |
|---|---|---|
| campus_link_invalid | The link does not match a supported campus URL. | Copy the event link from the calendar list and preview again. |
| campus_calendar_not_allowed | The calendar is not in CAMPUS_CALENDARS. | Stop and ask the release owner to review the allowlist. |
| bad_ics | The file has no usable event projection or has invalid structure. | Check the original page and leave the stored details unchanged. |
| too_large | The response exceeds the 512 KiB campus cap. | Stop and record the failure for the release owner. |
| campus_too_many_occurrences | The file has more than 400 sessions, including skipped ones. | Do not split it by hand; record the failure. |
| http_403, http_403_edge | The school or its edge refused the request. | Keep the stored row and check the page manually. |
| http_429 | The school throttled the request. | Stop retrying and wait before another manual action. |
| http_503 | The school endpoint is unavailable. | Keep the row and try a later manual refresh. |
| http_4xx, http_5xx, other http_* | The school returned another HTTP failure. | Record the code and check the original page. |
| unexpected_failure | The request failed without a usable HTTP response. | Check connectivity and the service logs before retrying. |
| bad_json | A response could not be decoded. | Record the code; do not import an unparsed response. |
| campus_import_ended | The previewed event has ended. | Do not import it; choose a current event. |
| campus_refresh_ended | The stored event has ended. | Leave it as history instead of refreshing it. |
| campus_refresh_too_soon | This row was checked less than a minute ago. | Wait until the row's minute has elapsed. |
| campus_moderation_block | The title or location was refused by the text filter. | Check the original page and escalate the refusal to a moderator. |
| campus_rate_limited | The administrator or site hourly limit was reached. | Wait for the hourly window; do not bypass the limit. |
| campus_preview_expired | The signed preview is older than 600 seconds. | Preview the link again before importing. |
| campus_unavailable | A required database function or table is unavailable. | Check the C+D release and schema availability. |
| campus_outcome_unknown | The database outcome could not be confirmed. | Reload the row before retrying the action. |
| timeout | The school request exceeded its five-second budget. | Keep the stored row and try another manual refresh later. |
| upstream_redirect | The school returned a redirect, which the fetcher will not follow. | Check the original page instead of following it automatically. |
| campus_uid_mismatch | An event UID does not match the link's event id. | Stop and check that the pasted link names the intended event. |
| campus_unexpected_tz | A date uses a timezone outside the supported campus projection. | Keep the row and record the unsupported form. |
| campus_request_invalid | The request shape or a field is invalid. | Correct the link or event selection in the admin view. |
| campus_preview_invalid | The preview signature, contents or administrator binding is invalid. | Discard it and preview again as the current administrator. |
| campus_import_invalid | The proposed import row is invalid. | Discard the preview and check the source event. |
| campus_refresh_event_invalid | The selected row is missing or is not a campus event. | Reload the admin list and select a campus row. |
| rate_limit_unavailable | The limit store did not give a valid decision. | Wait for the database service to recover before another action. |

#### Removing rows on request

Takedown requests arrive at the support address shown in the About block; the person who reads that mailbox forwards each one to a moderator the same day, and the 24 hours run from receipt.

Within 24 hours the moderator uses hide_event on each affected row. If it
has a discussion topic, take that down separately with takedown_content.
The release owner then runs exactly one of the following blocks as postgres
in the SQL editor, replacing the calendar and event placeholders with the
identifiers from the request. This is a supervised deletion, not a worker job.

```sql
-- One event.
DELETE FROM public.community_events
 WHERE source_type = 'campus' AND source_key = '<calendar>/<event>';
```

```sql
-- Every event of one calendar.
DELETE FROM public.community_events
 WHERE source_type = 'campus' AND split_part(source_key, '/', 1) = '<calendar>';
```

A link removed by key is not imported again: record its source_key (nothing else) in the project's STATUS_LOG, and check that record before importing a link from that calendar.

For a whole-calendar deletion, also submit a PR removing that calendar from
CAMPUS_CALENDARS. A single-key deletion does not change the allowlist.
The only foreign key pointing to community_events is duplicate_of, with
ON DELETE SET NULL; deleting an event does not take down its discussion topic.

## Member events switch

> When: `20261122035253_community_member_events` is applied, the P4.6 clients
> and an H5 release with the D-63 client are ready, the Community campus checks
> release has passed step 9 on both databases, and the Community member
> invisible-text release has passed step 6 on both databases. Enable staging
> first, then production separately.

The migration grants the member write channel, but new events are disabled
by default. `private.community_member_event_config` has one row with
`enabled = false`; `public.community_member_events_open()` reports the value
to clients. Only the release owner, or a person that owner approves by name
for this action, may turn it on.

**Before turning it on, all seven conditions hold for this database:**

1. `supabase/_ops/VERIFY_20261216021530_community_member_invisible.sql` passes
   and prints `community_member_events_switch|enabled=f`.
2. Somebody is assigned to handle member event reports within 48 hours,
   as required by DECISIONS D-28.
3. The H5 deployment reading this database includes the P4.6 client and the D-63
   client, whose `EVENT_INVISIBLE` is migration E's class.
4. No Mini Program version, release or trial, is in users' hands when the switch is
   turned on (the release owner confirmed this on 2026-12-11, DECISIONS D-63; confirm
   it again on the day). Before a Mini Program version reaches users, decide again how
   versions from before P4.6 are handled.
5. The Community campus checks release has passed step 9 on both databases.
6. The Community member invisible-text release has passed step 6 on both databases.
7. The Community public-content invisible-text release has passed step 7 on both databases.

**Turn it on**, as `postgres` in the database's SQL editor:

```sql
SELECT singleton, enabled FROM private.community_member_event_config;
UPDATE private.community_member_event_config
   SET enabled = true
 WHERE singleton
RETURNING enabled;          -- one row: true
```

**Check it:**

```sql
-- Exactly one row, on.
SELECT count(*) AS switch_rows, bool_and(enabled) AS enabled
  FROM private.community_member_event_config;

-- All three false: the API reads only the public function.
SELECT has_table_privilege('anon', 'private.community_member_event_config', 'SELECT') AS anon_reads,
       has_table_privilege('authenticated', 'private.community_member_event_config', 'SELECT') AS member_reads,
       has_table_privilege('service_role', 'private.community_member_event_config', 'SELECT') AS service_reads;

-- No column grants to anyone except the table owner (0).
SELECT count(*) AS non_owner_column_grants
  FROM pg_catalog.pg_attribute AS a
  JOIN pg_catalog.pg_class AS c ON c.oid = a.attrelid
  CROSS JOIN LATERAL pg_catalog.aclexplode(a.attacl) AS entry
 WHERE a.attrelid = 'private.community_member_event_config'::pg_catalog.regclass
   AND a.attnum > 0 AND NOT a.attisdropped AND entry.grantee <> c.relowner;

-- No API role has any column privilege (all three false).
SELECT role_name,
       pg_catalog.has_any_column_privilege(role_name, 'private.community_member_event_config', 'SELECT,INSERT,UPDATE,REFERENCES') AS any_column_privilege
  FROM pg_catalog.unnest(ARRAY['anon', 'authenticated', 'service_role']) AS api(role_name);

SELECT public.community_member_events_open(); -- true
```

**Turn it off** if needed. Closing stops only new event creation immediately;
organizers can still cancel their existing events and edit their notes.
Notes remain subject to the existing moderation checks.

```sql
UPDATE private.community_member_event_config
   SET enabled = false
 WHERE singleton
RETURNING enabled;          -- one row: false
```

Switch changes, oldest first (add each later change at the end of this list, with the database and the UTC time):
- Staging: turned on at 2026-12-18T03:55:42Z.
- Production: turned on at 2026-12-18T03:55:56Z.

`supabase/_ops/VERIFY_20261216021530_community_member_invisible.sql` can be run again
with either value; it reports the switch without requiring it off.
On a database where `20261223073549_write_retries_and_meetup_followups` is applied, run
`supabase/_ops/VERIFY_20261223073549_write_retries_and_meetup_followups.sql` wherever this section
names `VERIFY_20261216021530_community_member_invisible.sql`, in condition 1 and in the sentence
above: that file stops by design after K, and the file of K carries its checks on and prints the
same switch line.
On a database where `20261223172050_post_translation_server_owned` is applied, run
`supabase/_ops/VERIFY_20261223172050_post_translation_server_owned.sql` instead of
`VERIFY_20261223073549_write_retries_and_meetup_followups.sql`, in condition 1 and in the sentences
above: that file stops by design after L, and the file of L carries its checks on and prints the
same switch line.

On a database where `20261223172052_write_limits_and_moderation` is applied, run
`supabase/_ops/VERIFY_20261223172052_write_limits_and_moderation.sql` instead of
`VERIFY_20261223172050_post_translation_server_owned.sql`, in condition 1 and in the sentences
above: N carries those checks on with its function bodies and prints the same switch line.

On a database where `20261229171725_saved_search_ride_route` is applied, run
`supabase/_ops/VERIFY_20261229171725_saved_search_ride_route.sql` instead of
`VERIFY_20261223172052_write_limits_and_moderation.sql`, in condition 1 and in the sentences
above: Q carries those checks on with its function bodies and prints the same switch line.

On a database where `20270101020000_edit_my_topic` is applied, run
`supabase/_ops/VERIFY_20270101020000_edit_my_topic.sql` instead of
`VERIFY_20261229171725_saved_search_ride_route.sql`, in condition 1 and in the sentences
above: that file stops by design after T, and the file of T carries its checks on and prints the
same switch line.

## Hotfix deploy

> When: prod is broken and you need to deploy a fix without going through
> the usual PR review.

1. Branch off `main`:
   ```bash
   git checkout -b hotfix/<issue> main
   ```
2. Write the fix. Keep diff minimal.
3. Local validation:
   ```bash
   cd app && npm run type-check && npm run build:h5
   ```
4. Commit + push:
   ```bash
   git push -u origin hotfix/<issue>
   ```
5. **GitHub → Pull Request.** Wait for CI green (~3 min). Branch protection
   requires CI pass + linear history; merge with squash-or-rebase once green.
   (If auto-merge is enabled on the repo, click "Enable auto-merge" so the
   merge fires automatically when CI passes.)
6. Merging deploys nothing (vercel.json turns Git deployments off): the fix
   reaches users only with the next supervised H5 release. After that release,
   monitor Sentry for new error patterns.

If `--no-verify` is needed to skip the pre-push hook (e.g., type-check is
broken because of an unrelated upstream issue), document why in the
commit message.

## Sentry alert response

### Alert just fired ("> 10 events in 5 min")

1. Click the alert link → opens the Issue in Sentry.
2. **Top of issue:** the exception message + first/last seen timestamps. If
   "first seen" is < 30 min ago and matches a recent deploy → likely a regression.
3. **Stack trace:** with source maps, this resolves to `src/...vue:N`. Without
   source maps, you'll see `at e (assets/index-Xyz.js:1:N)`. To fix: see
   [Source maps not working](#source-maps-not-working) below.
4. **Breadcrumbs:** what the user did before the error. Look for an `xhr` /
   `fetch` to a Supabase RPC that 4xx'd just before.
5. **Tags → release:** the 7-char SHA. `git show <sha>` to see the commit.
6. If it's noise (third-party browser extension throwing in our code, etc.)
   → Sentry → Issue → "Ignore" with `Forever`.
7. If it's real → file a bug, link the Sentry issue, fix per [Hotfix deploy](#hotfix-deploy).

### Creating the alert rule (do this once, before launch)

The "alert just fired" flow above assumes a rule exists. Errors are captured
without one, but nobody is told — you'd only find them by opening the dashboard.

1. Sentry → Alerts → Create Alert → "Issues".
2. Add condition: an issue is seen by more than **10 events in 5 minutes** (tune later).
3. Add a second rule: "A new issue is created" → catches first-seen regressions right after a deploy.
4. Action: notify your email (free tier supports it). Add Slack/Discord later if you want faster response.
5. Save. That's the whole ask for a beta — no on-call rota needed.

As of 2026-08-14 all of this already exists: `ericxu/javascript-vue` carries three
enabled issue rules, two scoped to `environment: production` with an Email action,
both last triggered 2026-08-13. Treat the steps above as the recipe for rebuilding
them, not as outstanding work.

The thing worth watching is the opposite failure: an alert that fires so often it
teaches you to ignore mail. `account_private_storage_cleanup_unverified` was 83 of
roughly 103 total events over 24 days — every request from a visitor whose
localStorage is unavailable (crawlers, storage-blocked browsers) reported once per
page load. With the >10-events-in-5-minutes rule live, one fast crawl pages you.
That specific source is fixed; if a new rule starts firing daily, check whether the
volume is one condition repeating before you tune the threshold.

### Server-side alerts and what they actually mean

Client errors are only half of what Sentry carries. These come from Vercel
functions, where nobody is watching a screen — the `logger` tag says which.

| logger | message | what is actually broken | first action |
|---|---|---|---|
| `api/data-retention` | sweep failed | the hourly deletion the privacy policy promises is not running | [Ephemeral data retention](#ephemeral-data-retention) |
| `api/data-retention` | backlog remains after capped batches | one run hit its batch cap — self-corrects unless the count keeps climbing | watch the count for a few hours |
| `api/banner-upload-gc` | sweep failed | orphaned managed uploads are accumulating in Storage | check the Storage bucket size |
| `api/auth/delete-account` | deletion jobs left pending | someone asked to be deleted and is still in the database | `account_deletion_jobs` → find the stuck stage |
| `api/auth/delete-account` | job store unavailable | the deletion worker cannot read its queue at all | check `SUPABASE_SECRET_KEY` and the table |
| `api/resend-webhook` | hard bounced / marked as spam | mail is failing after Resend accepted it | see below |
| `api/notification-digest` | any | the nightly digest run had send or mark failures | check the digest run's Vercel log |
| `api/background-jobs` | community events sync needs attention | CAACI sync failed or partial, or rows were rejected; `apply_*` codes point to Supabase | [CAACI events sync](#caaci-events-sync) |
| `api/background-jobs` | report alert failed | the mail about a new report did not go out; the Reports queue still shows the report | check `RESEND_API_KEY`, `REPORT_ALERT_TO` and the Resend log |

**The repeat count is the signal, not the single event.** Sentry groups these by
message, so a cron that has failed every hour for a week is one issue with a
count of 168 — that is what distinguishes a stalled sweep from an upstream blip.
An alert firing once and never again usually needs nothing.

**Bounces and complaints are a launch risk, not a per-user annoyance.** Mail
providers score the sending domain on those rates, and the same domain carries
the `.edu` verification codes people need to sign in. A reputation slide shows
up first as "new users never receive their code."

### Enabling delivery alerts (Resend webhook)

`/api/resend-webhook` is inert until it has a secret — it returns 503 and
reports nothing. To turn it on:

1. Resend → Webhooks → Add endpoint → `https://www.illinimarket.com/api/resend-webhook`.
   Use `www`, not the apex: `illinimarket.com` answers 308 and redirects there,
   and a signed webhook POST that has to survive a redirect is one receiver
   behaviour change away from silently delivering nothing.
2. Select at least `email.bounced`, `email.complained`, `email.failed`,
   `email.suppressed`, `email.delivery_delayed`. Selecting the rest is harmless:
   delivered/opened/clicked are acknowledged and dropped so they cannot bury
   the five that matter.
3. Copy the signing secret (`whsec_...`) → Vercel → Settings → Environment
   Variables → `RESEND_WEBHOOK_SECRET`, **Production only**. Then redeploy —
   a Vercel function reads the env snapshot taken at deploy time, so the
   variable does nothing until a new deployment exists.
4. Confirm the secret is actually bound before trusting the endpoint. An
   unsigned POST answers 503 while it is missing and 401 once it is present:

   ```sh
   curl -s -X POST -H 'Content-Type: application/json' -d '{}' \
     https://www.illinimarket.com/api/resend-webhook
   # before: {"error":"not_configured"}   after: {"error":"unauthorized"}
   ```

5. Verify end to end with Resend's "Send test event": a delivered event should
   return 200 and create no Sentry issue; a bounced one should create exactly one.

Rotating the secret is safe to do live — Svix signs with every currently-valid
key during the overlap window, and the handler accepts any of them.

### Source maps not working

Symptom: stack traces are minified (`at e (assets/index-DRvVKW3T.js:1:54312)`).

Check, in order:
1. **Vercel env vars** present? `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT`.
   Scope each credential to its reviewed Production or isolated trusted Preview
   Sentry project; never copy a production token across all environments.
2. **Vercel build log** for the deploy that produced the broken Issue. Search
   for `[sentry-vite-plugin]`. Should show `Successfully uploaded source maps`.
   - "no auth token" → step 1 failed.
   - "release X already has artifacts" → benign, source maps got there.
   - upload error → check the auth token has scope `project:releases` + `project:write`.
   A local `vercel build` intentionally skips upload when it has no
   `VERCEL_GIT_COMMIT_SHA`, even if preview credentials were downloaded. For a
   deliberate manual upload, set a unique `VITE_RELEASE` together with
   `SENTRY_UPLOAD_SOURCEMAPS=true` for that one build.
3. **Sentry → Releases → <sha>**. Should list 5-20 .js + .map files. If 0 → the
   plugin didn't upload (build log is the source of truth).
4. **Sentry → Issue → Tags → release** matches the sha in #3? If they differ,
   the bundle was built from a different commit than what got uploaded — usually
   means the build skipped sourcemaps for that one release (rare; redeploy).

### Vercel Function inventory before deploy

Vercel treats every public `.js`, `.mjs`, `.ts`, or `.tsx` file under `api/` as
a Function. API tests therefore keep a leading underscore (which Vercel ignores)
and `.vercelignore` also removes test suites from uploaded source. After
`vercel build --yes`, verify the prebuilt artifact before any deploy:

```bash
find .vercel/output/functions -type d -name '*.func' -print | sort
node --test scripts/vercel-function-boundary.test.mjs

# Required before `vercel deploy --prebuilt`. These values are non-secret and
# must identify the reviewed artifact; a CI/local stub manifest is rejected.
PREBUILT_EXPECTED_VERCEL_ENV=preview \
SUPABASE_EXPECTED_PROJECT_REF=<20-char-staging-ref> \
DEPLOYMENT_APP_ORIGIN=https://<reviewed-preview-host> \
PREBUILT_EXPECTED_GIT_SHA=<full-reviewed-commit-sha> \
node scripts/verify-prebuilt-deployment.mjs
```

The inventory must contain only the 21 runtime API Functions (the 20 business
endpoints plus `api/404.func`) and no `*.test.func` directory. Both counts are
asserted in code — `api/_deployment-boundary.test.mjs` pins the 20 Supabase-backed
entrypoints and `api/_edge-redirect-runtime-boundary.test.mjs` pins all 21 — so
trust those over prose; this paragraph said 20/19 until 2026-08-14. The generated
route for `/api/:path* -> /api/404.js` must remain before the SPA
`/(.*) -> /index.html` fallback so an unknown API returns stable JSON 404
instead of `200 text/html`. `scripts/vercel-function-boundary.test.mjs` checks
the exact source/artifact inventory, route order, `/api` root/nested matching,
and the compiled 404 response. Treat any inventory or route drift as a release
blocker; do not paper over a test Function with a rewrite, because a prebuilt
deploy would still ship the unwanted Function bundle.

The H5 build also emits `deployment-manifest.json` with only non-secret tier,
project-ref, app-origin, release, and commit evidence. Production/Preview builds
fail before output when `DEPLOYMENT_EXPECTED_VERCEL_ENV` or
`SUPABASE_EXPECTED_PROJECT_REF` disagrees with the auto-injected Vercel identity.
Production additionally requires an explicit exact `DEPLOYMENT_APP_ORIGIN`.
Preview derives its unique current origin from auto-injected `VERCEL_URL`; an
optional explicit Preview origin must match it exactly. The prebuilt verifier
still requires the operator to provide the exact reviewed artifact origin.
Merely passing the Function inventory test does not make a stub or stale
artifact a release candidate.

## Privileged Supabase key incident / rotation

> When: a legacy `service_role` JWT or newer `sb_secret_...` key was committed,
> leaked, or no longer has a valid owner. Treat this as a full-database access
> incident, not a five-minute hygiene task.

Supabase is deprecating legacy `anon`/`service_role` JWT API keys. The local
candidate release now supports `SUPABASE_SECRET_KEY`,
`SUPABASE_PUBLISHABLE_KEY`, and `VITE_SUPABASE_PUBLISHABLE_KEY`, while keeping
the old variables as rolling fallbacks. Opaque keys use `apikey`; only a real
user JWT (or a legacy JWT-shaped key during the transition) uses Authorization.
Do not paste a new key into an old variable as an unreviewed shortcut. Follow
the current [Supabase API-key migration guide](https://supabase.com/docs/guides/getting-started/migrating-to-new-api-keys),
the repository's [public audit index](docs/audit/README.md),
and complete the real-provider matrix before disabling legacy keys.

### Pre-flight

- [ ] You're logged into Supabase as project owner.
- [ ] You're logged into Vercel as project owner.
- [ ] Incident owner assigned; exposure source contained; logs/repository/key
      history and affected time window preserved.
- [ ] You can reach the admin dashboard with a separate admin token and have a
      read-only post-change validation plan.
- [ ] A release supporting the intended key type passed API/Auth/Storage/RPC
      tests in staging. Existing H5 and mini-program clients were included in
      the compatibility inventory.

### Procedure

1. Determine whether the exposed value is a rotatable `sb_secret_...` key or
   a legacy JWT-based `service_role` key. Do not log the value while checking.
2. For `sb_secret_...`: create a separate named secret key in **Settings → API
   Keys**. Add it to the already-compatible backend, redeploy, and validate
   every privileged route. Only then delete the compromised key; deletion is
   irreversible.
3. For legacy `service_role`: do not use the obsolete "Reset" recipe. Set the
   new named secret in `SUPABASE_SECRET_KEY`, add the publishable aliases,
   deploy the reviewed compatibility release, inventory old public/mobile
   clients, and follow Supabase's current legacy-key/JWT-signing-key procedure.
   Disabling legacy keys before clients are migrated can break anonymous reads
   and active sessions.
4. Inventory and update Vercel Production/Preview/Development, cron jobs,
   scripts, webhooks/`pg_net`, CI secrets, local operator vaults, and any other
   deployment. New secret keys used by webhooks belong in the `apikey` header,
   not `Authorization: Bearer`.
5. Validate admin, Auth admin, PostgREST RPC, Storage list/delete, email/cron,
   account deletion, and user login/refresh paths. Monitor 401/403/5xx and
   Sentry before revoking the old key.
6. Revoke/delete the exposed key only after the inventory is green. Preserve
   the incident timeline and record all affected data/actions for follow-up.

The public URL/publishable key are not secrets, but they still belong in the
compatibility inventory because disabling a legacy anon key can break shipped
clients. Never assume GitHub Actions, a webhook, or an old preview is out of
scope without checking.

## Migration roll-forward (preferred over rollback)

When a migration is broken in prod, "fix forward" almost always beats
"roll back the migration" because rollbacks lose data.

1. Diagnose: `SELECT * FROM admin_audit_log ORDER BY created_at DESC LIMIT 50;`
   often shows the failure pattern.
2. Write a unique 14-digit UTC timestamp migration that reverses the broken change without
   dropping data. Examples:
   - Bad column type → `ALTER TABLE … ALTER COLUMN … TYPE … USING …`
   - Bad RLS policy → `DROP POLICY` + new one with correct logic
   - Bad trigger → `DROP TRIGGER … ON …; CREATE TRIGGER …`
3. Run its read-only PRECHECK, backup/staging rehearsal, then apply the exact
   reviewed file through the production migration path. Do not run a blind
   `db push` while the ledger/schema drift remains unresolved.
4. Run the matching VERIFY and behavioral regression plus the same query that
   detected the failure.
5. PR + merge as a normal commit (no need for hotfix path unless prod is
   actively broken).

## WeChat callback replay hardening rollout

> When: shipping `20260722024000_harden_wechat_callback_replay.sql` and the
> matching `/api/wechat-callback` build. This is a database-first rollout. Do
> not publish the API merely because its Node tests pass.

> **Production gate:** the callback now accepts only WeChat 安全模式 POST:
> `msg_signature` authenticates Token + timestamp + nonce + `Encrypt`, then the
> receiver performs AES-256-CBC/K=32 PKCS#7 decryption and verifies the trailing
> AppID before any database or Storage operation. JSON and XML encrypted
> envelopes/events are supported; plaintext POSTs and compatibility-mode
> envelopes carrying extra plaintext event fields fail without side effects.
> Event-level idempotency remains defense in
> depth, not a substitute for this body authentication. Keep
> `media_check_async` disabled in production until the exact deployed build and
> environment pass a real WeChat provider retry canary.
> `WECHAT_MEDIA_ASYNC_ENABLED` is the independent fail-closed switch and must
> remain absent/false until that canary passes. `WECHAT_APPID`,
> `WECHAT_PUSH_TOKEN`, and the exact 43-character `WECHAT_ENCODING_AES_KEY` are
> mandatory before the flag can enable image enqueue. `WECHAT_APPSECRET` must
> still be present for synchronous text moderation; do not remove it as a
> workaround for callback risk. Identity login has a separate exact-string
> `WECHAT_LOGIN_ENABLED=true` gate. Keep it absent/false for the first release,
> so shared content-safety credentials cannot make the dormant login route
> reachable. When the media flag is absent, image
> enqueue returns 503 and callback POST returns 503 before reading a body or
> touching database/Storage; the signed GET configuration handshake remains
> available.

1. Confirm the exact target, backup/restore point, operator approval and
   migration ledger. Every lower migration, including `20260720035037`, must
   already be reconciled; do not use a max-version shortcut.
2. Run
   `PRECHECK_20260722024000_harden_wechat_callback_replay.sql`. It is read-only.
   Any missing `wechat_media_checks` key/RLS contract, object-name collision or
   pre-existing ledger row is a stop condition.
3. Apply the exact manifest-pinned `20260722024000` file through the approved
   ledger-aware executor. Then run its read-only VERIFY. VERIFY must prove the
   deny-all/RLS receipt table, event-key/canonical-payload SHA-256 fields, strict
   five-minute-past/one-minute-future first-delivery window, exact retention
   indexes, and service-role-only claim/complete/release RPCs.
4. Wait for the PostgREST schema reload and confirm all three RPC signatures
   are visible to the service role before publishing the API. If the API is
   deployed first, valid POST callbacks safely return 503, but WeChat delivery
   is interrupted; roll the API back until the database gate is ready.
5. Run
   `REGRESSION_20260722024000_harden_wechat_callback_replay.sql` only in a
   disposable local/staging PostgreSQL 16/17 database. It must end in ROLLBACK
   and prove past/future no-write rejection, same-trace/different-verdict
   conflict, equivalent concurrent delivery, active lease, completion replay,
   zero-row DB-first mapping compatibility and rollback-atomic media cleanup.
   Never run this synthetic regression in production.
6. Deploy the matching callback API at an exact reviewed SHA. In isolated
   staging, use a disposable media object and a real WeChat callback canary:
   configure the matching AppID/Token/EncodingAESKey in **安全模式** (never 明文
   or 兼容), then prove `msg_signature`, encrypted `Encrypt`, AES/AppID
   verification and the selected JSON/XML format,
   then one pass/review or risky verdict and a provider retry using a changed
   timestamp/nonce/signature. JSON key reordering must remain the same event;
   the completed retry must return 200 without a second Storage deletion or
   mapping side effect, while a different verdict for the same trace_id must
   conflict. Confirm logs contain only stable error codes, never a trace_id,
   raw signature, decrypted payload or request body.

If the API needs rollback after the database migration, use only a reviewed
event-key-aware bridge build. **Do not roll back to the legacy callback** that
identifies receipts by query signature/body bytes or deletes mappings outside
the completion transaction. The additive table/RPC migration may remain
installed; do not drop its ledger or replay history. A currently processing
duplicate returns retryable 503 by design—acknowledging it early could lose the
event if the original worker subsequently fails.

## 2026-07 candidate release sequence

> This is the reviewed operational order for the historical 41-migration
> 2026-07 audit candidate. Later forward-release steps are outside that
> denominator. It is **not** authorization to change production. Stop before the
> first mutating step unless the release owner has approved the exact target,
> backup/rollback point, migration hashes, and operator.
> Migration SQL always follows its unique, increasing 14-digit version order.
> Every new version must be a real UTC timestamp. The already-frozen
> `20260718240000` through `20260718280000` tranche-coded filenames are legacy
> exceptions, not examples to copy or rename. Product tranches below coordinate
> matching API/client releases; they never authorize applying a later-version
> SQL file ahead of an earlier pending migration, except for the explicit
> 18160000/19151729 and 18250000/19170019 partial-ledger repairs documented in
> steps 7 and 11.

1. Freeze unrelated changes. Export the production migration ledger and exact
   schema/grants/policies/functions, resolve the known drift, back up database
   rows and Storage object bytes separately, and rehearse restore into an
   isolated target. Verify every reviewed migration byte from the directory the
   manifest paths are relative to; any mismatch is a stop condition:

   ```bash
   (cd supabase/migrations && shasum -a 256 -c manifest.sha256)
   ```

2. For the historical 2026-07 base gate, in two independent fresh PostgreSQL
   17 environments, replay all 88 historical + 41 candidate migrations and every applicable
   PRECHECK/VERIFY/rolled-back REGRESSION file, then compare normalized schema
   outputs. Re-run only the tail fixes that explicitly declare themselves
   re-entrant and require a zero schema diff before/after that pass; first-time
   schema migrations such as `20260718200000` are intentionally one-shot and
   must not be misreported as idempotent. Repeat the same operational order
   against production-like staging. This proves replayability only;
   production reconciliation and post-deploy verification remain separate
   gates.
3. Run every currently applicable production PRECHECK read-only. The WeChat
   retirement PRECHECK intentionally fails while the legacy map is non-empty;
   defer that one check until step 6. Any other mismatch is a stop condition,
   not a reason to edit or skip the guard.
4. Apply the compatibility-first foundation in timestamp order:

   - `20260717092804` through `20260717194842` (public write boundaries,
     block/report/lifecycle/evidence/deletion/Illini verification);
   - `20260718120000` and `20260718130000` (appeal intent and advisory
     fingerprint signal).

   Run each matching VERIFY and behavioral matrix before advancing. Keep the
   guarded legacy consent RPC overloads and legacy Supabase keys enabled for
   rolling clients.
5. Add environment variables additively: `VITE_SUPABASE_PUBLISHABLE_KEY`,
   `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `CRON_SECRET`, and the
   strict-HTTPS live-email origins (`DIGEST_APP_URL` / `MEETUP_APP_URL`).
   Non-H5 builds also require a valid `VITE_BASE_URL`. Do not paste an opaque
   key into an old variable, revoke a legacy key, expose a secret through
   `VITE_*`, or let preview email links default to production.
6. Deploy the reviewed passwordless WeChat route and wait for in-flight legacy
   requests to drain. Dry-run `scripts/retire-wechat-passwords.mjs`; with a
   separate apply approval, run it for real. Verify the map is empty, run the
   retirement PRECHECK, and only then apply
   `20260718140000_retire_wechat_password_credentials.sql`. Stop if any
   account still depends on a password credential.

   ```bash
   node scripts/retire-wechat-passwords.mjs
   node scripts/retire-wechat-passwords.mjs \
     --apply --confirm RETIRE_WECHAT_PASSWORDS
   ```
7. Apply `20260718150000` retention and `20260718160000` suspension visibility.
   Run both VERIFY files. Manually invoke `/api/data-retention` until no backlog
   remains, then verify anon/A/B/suspended/admin visibility and writes,
   including natural expiry and early lift. Never broaden retention to legal,
   moderation or audit data as an incident shortcut.

   One narrowly reviewed partial-ledger exception exists for a production
   database that has already recorded `18160000` but whose matching VERIFY is
   stopped only by historical PUBLIC/anon/authenticated ACL drift on
   `public.posts` or `public.post_items`. After the 19151729 PRECHECK proves the
   exact expected 18160000 RLS/policy shape, a ledger-aware executor may apply
   and record `20260719151729_reconcile_plaza_base_table_acl.sql` immediately,
   then rerun both its VERIFY and the 18160000 VERIFY. This does not mark any
   intervening lower version as applied: every missing version must still be
   installed and recorded explicitly. Do not use a max-version-only runner for
   this case. After 18280000, rerun the 19151729 VERIFY to prove the broad ACL
   reconciliation converged on the same Plaza contract.
8. Apply the administrator foundation in timestamp order:

   - `20260718170000` required actor attribution;
   - `20260718180000` atomic/idempotent mutations with required audit;
   - `20260718190000` least-privileged capabilities and owner recovery;
   - `20260718200000` managed banner upload saga and leased GC.

   Exercise role denials, required-audit rollback, owner recovery, banner
   attach/detach/GC and exact managed image URLs. New or changed banners cannot
   use arbitrary HTTPS images; unchanged historical rows are compatibility-only.
   `18190000` intentionally backfills every historical token to `operator`;
   never infer an elevated role from cached name/email or from recent use. If
   no reviewed owner exists, the first exact token/profile promotion is an
   external break-glass operation with its own case and second reviewer. After
   the lifecycle API is live, use that verified owner to mint and independently
   exercise a second recoverable owner before declaring the administrator
   backend operational.
9. Deploy the product-integrity tranche with the matching client/API build:

   - `20260718210000` exact deal-attributed ratings;
   - `20260718220000` covering FK indexes;
   - `20260718230000` authoritative public text/media/Storage boundaries.

   `230000` intentionally makes public chat text-only and aligns `item-images`
   to the client's 5 MiB image limit. Old clients may receive a safe rejection
   for retired media behavior. Verify publish/edit, Plaza, avatar, owner quota,
   outcome-unknown and orphan cleanup before progressing.
10. Apply `20260718240000_private_conversation_realtime.sql`, deploy the exact
    private-topic client, and canary Auth handshake, participant topics,
    teardown, reconnect and polling fallback. Realtime “public access” is a
    dashboard setting, not a migration: turn it off only after every supported
    shipped client has migrated or been retired, then repeat the A/B/
    nonparticipant matrix. Supabase owns `realtime.messages` and may retain its
    owner-issued, non-grantable S/I/U base ACL for API roles; application
    authorization comes from the exact authenticated SELECT/INSERT policies.
    Do not attempt to GRANT/REVOKE that managed table to make an app-level ACL
    assertion green, and do not strand an old mini-program build to make an
    advisor green.
11. Deploy the email-delivery tranche and its routes together:

    - `20260718250000` exact meetup event/notification attribution;
    - `20260718260000` atomic meetup + unread reminder seeding;
    - `20260718270000` shared immediate/digest claim, lease and provider key.

     The daily digest handles meetup notifications with no provider attempt
     and those confirmed as returned after every send was explicitly refused
     (4xx except 408 and 409). A timeout, broken connection, or 5xx keeps the notification
     on the immediate path, even if a later retry is explicitly refused.
     Returned notifications are sent by the digest only while `DIGEST_LIVE=true`, and only
     within its seven-day window. While the digest is off, explicitly refused meetup mail
     is not resent automatically. Delivery failures report one Sentry alert with a fixed outcome.
     Only outcome `requeued` confirms that delivery has been handed back to the digest.
     Even explicit refusals do not establish digest ownership when earlier attempt history
     is unreadable or requeue does not confirm success.

     - `immediate` retains or conservatively assumes immediate ownership, so do not rely on
       digest delivery and inspect the notification and provider records before retrying.
     - `requeued` confirms that the notification is eligible for the digest within its live
       flag and seven-day window, so avoid a competing manual resend.
     - `not_attempted` means this request made no provider call, with a clear zero from begin
       and no earlier attempt observed if begin was reached; it does not rule out ownership
       or a send by an earlier request.
     - `unknown` means requeue threw and may have committed before its response was lost,
       so inspect the database and provider records before any resend.
     - `test_mail` means a synthetic send to `DIGEST_TEST_EMAIL` was attempted without
       claiming a real notification or handing it to the digest.

    A second narrowly reviewed partial-ledger exception exists for a production
    database that has recorded and verified `18250000`, but whose `18260000`
    PRECHECK stops only because historical table ACLs still make
    `public.meetups.reminded_at` client-mutable. Run
    `PRECHECK_20260719170019_reconcile_meetups_acl_boundary.sql`; if it proves
    the exact current meetup policy/RPC prerequisites, apply and record the
    exact `20260719170019` migration immediately, run its VERIFY, then rerun the
    `18260000` PRECHECK. This exception does not apply or record `19164126`, nor
    does it mark any other intervening lower version as applied. After
    `18280000`, rerun the `19170019` VERIFY to prove the broad ACL tail retained
    the same 13-column authenticated read, RPC-only write and service CRUD
    contract.

    Run synthetic test mode first; it must contain only synthetic content.
    Then run a one-recipient live canary with an approved address, verified
    sender and explicit app origins. Exercise immediate-vs-digest overlap,
    provider timeout/ambiguous acceptance, completion loss, retry, block and
    unsubscribe. Keep live flags off until canary and alerting are green.
12. Apply `20260718280000_reconcile_app_table_acl_boundaries.sql` as the final
    Data API ACL reconciliation before the administrator lifecycle tail. It
    removes inherited/default privilege drift, grants only the exact public and
    account-private columns used by the shipped clients, and keeps new profile
    columns private until explicitly reviewed. Run its PRECHECK, VERIFY and
    anon/A/B/service behavioral regression; a policy existing is not proof that
    the corresponding table/column privilege is safe or usable.
13. Apply the administrator lifecycle, deterministic pagination and real FK
    index tail in exact version order:

    - `20260719010000` owner-only audited token issue plus exact/admin-ID
      revocation lifecycle;
    - `20260719020000` forward-only verified-owner and direct token-mutation
      concurrency reconciliation;
    - `20260719030000` reconciliation-fence and digest-meetup indexes;
    - `20260719082600` deterministic unique-key ordering for every paginated
      administrator RPC that previously ended on a non-unique business field;
    - `20260719083511` full FK indexes for report, token and suspension history
      that an earlier verifier had incorrectly treated as covered by unrelated
      business-predicate partial indexes;
    - `20260719151729` narrowly scoped Plaza base-table ACL reconciliation. If
      the reviewed 18160000 partial-ledger exception already recorded it, do
      not replay it here; rerun its VERIFY instead;
    - `20260719164126` final managed Realtime Authorization reconciliation. It
      rebuilds only the two exact authenticated policies and deliberately does
      not GRANT or REVOKE the Supabase-owned `realtime.messages` table;
    - `20260719170019` exact meetup table ACL reconciliation. If the reviewed
      18250000/18260000 partial-ledger exception already recorded it, do not
      replay it here; confirm its exact ledger row and rerun its VERIFY;
    - `20260719174928` trigger-only function ACL reconciliation. It
      preserves the currency-exchange write guard as a trigger while denying
      direct API-role execution and pins the function to `pg_catalog`;
    - `20260720035037` admin appeal-decision and session-metadata hardening;
    - `20260722024000` WeChat callback timestamp/replay claim hardening;
    - `20260722033904` legacy 014/015 version-collision reconciliation.
      Its read-only precheck sizes any backfill and validates JSON/i18n plus
      legacy linkage. If the old single-item column remains, the migration
      copies only missing same-owner pairs through migration 041's FK/cap
      contract and proves pair equivalence before retiring the old objects;
    - `20260722080918` exact 31-policy `auth.uid()` initplan optimization. It
      preserves every policy command, role and business expression while
      caching only row-independent identity calls once per statement;
    - `20260722081137` in-place `pg_trgm` relocation from API-exposed `public`
      to `extensions`, with both invoker search RPC paths fixed first and all
      four existing GIN trigram indexes preserved by OID dependency;
    - `20260722081141` future-function default-privilege hardening plus the
      retirement of only the three stale authenticated overloads for
      onboarding, consent and appeals. The expected-account replacements must
      already be the only supported client calls before this migration runs;
    - `20260722145042` last-active-owner continuity and identity-safety
      reconciliation across issue, authorization, inventory, exact/batch
      revoke and direct table mutation;
    - `20260722152000` indexed read-only negative authorization probe so random
      invalid bearer traffic does not acquire the global administrator locks;
    - `20260722161200` forward-only trigger reconciliation that prevents a
      direct `last_used_at`-only write from clearing the final recoverable
      owner's presentation signal.

    Run `PRECHECK_20260719_admin_token_lifecycle_rpc.sql` before `19010000`.
    After `19010000` is recorded, run the distinct
    `PRECHECK_20260719020000_admin_owner_recovery_concurrency.sql`; the former
    precheck intentionally rejects an already-installed lifecycle tail and is
    not a substitute. The ledger-aware migration executor must establish, in
    the **same database session** used for `19020000`, bounded session settings
    equivalent to:

    ```text
    PGOPTIONS='-c lock_timeout=5s -c statement_timeout=2min' <approved-ledger-aware-migration-command>
    ```

    Confirm both settings with `SHOW` in the executor log. Do not run `\i` or
    raw `psql -f` as a shortcut if that bypasses atomic migration-ledger
    recording. If the approved executor cannot preserve those settings, stop;
    drain the sessions reported by the precheck and use a reviewed maintenance
    path rather than allowing the table lock to wait without a deadline.

    Before `145042`, run
    `PRECHECK_20260722145042_harden_last_active_owner_revoke.sql`; after apply,
    run its VERIFY. Only then run the 152000 PRECHECK, migration, and VERIFY.
    The second precheck deliberately requires the first migration's canonical
    identity predicate. After 152000 VERIFY, run
    `PRECHECK_20260722161200_protect_admin_owner_presentation_signal.sql`, apply
    161200, and run its VERIFY. All three matching rollback-only REGRESSION
    scripts belong on an isolated staging/local database and must never run
    against production.

    Before `19030000`, run its PRECHECK. A missing target index on a relation
    above 64 MiB is a stop condition: prebuild the exact index concurrently in
    an approved maintenance path, verify it, then let the migration's guarded
    `IF NOT EXISTS` be a no-op. Finish its index work with the `19030000`
    VERIFY. Its historical global check is superseded by the stricter final
    `19083511` VERIFY below; do not treat the earlier partial-index rule as the
    final FK coverage gate.

    Before `19082600`, run
    `PRECHECK_20260719082600_deterministic_admin_pagination_order.sql`. It must
    see the preceding tail indexes plus the exact current RPC and unique-key
    shapes. Apply the function-only migration, then run its matching VERIFY;
    the VERIFY requires report grouping, suspension, appeal, audit and Plaza
    post ordering to end in their stable unique keys and requires every RPC to
    remain executable only by `service_role`. Exercise equal-timestamp and
    equal-priority rows across a page boundary before publishing the console.

    Finally run
    `PRECHECK_20260719083511_release_tail_full_fk_indexes.sql`. A missing target
    index on a relation above 64 MiB, any active/prepared target writer, any FK
    shape mismatch, or any conflicting same-named index is a stop condition.
    Prebuild the exact named index concurrently only through an approved
    maintenance path; otherwise apply `19083511` with its bounded lock/statement
    deadlines. Run its matching VERIFY as the authoritative FK-tail gate. It
    accepts a partial index only when a single nullable FK column's
    entire predicate is exactly that same column `IS NOT NULL`; status,
    revocation, lift or other business predicates do not count as FK coverage.

    Next, either apply 19151729 in normal version order or, for the reviewed
    partial-ledger case, confirm its exact ledger row. Run
    `VERIFY_20260719151729_reconcile_plaza_base_table_acl.sql` after 18280000
    in both cases. The migration must preserve `service_role`, reject inherited
    or grant-option application-role drift, and match the exact Plaza policy
    contract; a same-named policy is not sufficient.

    Finally run
    `PRECHECK_20260719164126_reconcile_managed_realtime_authorization_contract.sql`,
    apply `20260719164126` in normal version order, and run its matching VERIFY.
    The accepted hosted baseline is owner-issued, non-grantable S/I/U with no
    column ACL or parent-role inheritance. PUBLIC, another grantor, grant
    option, DELETE/TRUNCATE/REFERENCES/TRIGGER, or PostgreSQL 17 MAINTAIN is a
    stop condition. The policy dependency gate must also retain authenticated
    SELECT on `conversations.id/buyer_id/seller_id`, USAGE on
    `public/auth/private/realtime`, and EXECUTE on `auth.uid()`,
    `realtime.topic()` and `private.current_user_can_access_pair(uuid,uuid)`;
    an exact policy expression without those effective grants is not usable.
    Exercise the rollback-only regression only in disposable local/staging
    PostgreSQL, never production.

    Finally run
    `PRECHECK_20260719170019_reconcile_meetups_acl_boundary.sql`. Apply
    `20260719170019` in normal order, or confirm its exact ledger row if the
    reviewed reminder-state exception already installed it. Its VERIFY must
    prove anon/PUBLIC have no table or column access, authenticated can select
    only the 13 reviewed client columns and cannot directly write or read
    `reminded_at`, service_role has CRUD without grant option, and the three
    authenticated meetup RPCs plus RLS policy remain intact. PostgreSQL 17
    MAINTAIN, inherited ACLs, another grantor or column drift are stop
    conditions. Never run its rollback-only REGRESSION in production.

    Next, run
    `PRECHECK_20260719174928_reconcile_trigger_only_function_acl.sql`, apply
    `20260719174928` in normal order, and run its matching VERIFY. The VERIFY
    must prove the exact BEFORE ROW INSERT/UPDATE trigger, guarded `category`
    column, function body/identity, SECURITY INVOKER posture, `pg_catalog`
    search path and effective ACL provenance. Exercise the rollback-only
    REGRESSION only in disposable local/staging PostgreSQL, never production.

    Continue in strict ledger order with the 20035037 appeal hardening and its
    PRECHECK/VERIFY, then the separately documented 22024000 WeChat callback
    sequence. Last, run the read-only
    `PRECHECK_20260722033904_reconcile_legacy_migration_versions.sql`. Treat
    missing-item, cross-owner, cap, invalid JSON/i18n, unexpected NULL volume,
    table size, lock-window, or ledger findings as stop conditions. After a
    production-like rehearsal, apply the exact
    `20260722033904_reconcile_legacy_migration_versions.sql`, then run
    `VERIFY_20260722033904_reconcile_legacy_migration_versions.sql`. Confirm there is
    exactly one migration file for every numeric version, the manifest passes,
    version 014 has both `defective` and the two `image_dimensions` columns,
    version 015 has the five i18n columns, `public.post_items` exists, and the
    obsolete `posts.attached_item_id`, ownership trigger/function and index do
    not exist. Preserve the exported precheck counts as change evidence. Do not
    infer linkage migration from the replacement table's existence alone. Do
    not repair the production 014/015 ledger names: their canonical
    `condition_defective` / `content_i18n` rows are already correct.

    Record explicitly that hosted state is schema-convergent but byte-divergent
    from the five pre-repair repository snapshots archived under
    `_ops/forensics/reviewed-history-repairs/`. The Supabase ledger does not
    store SQL content hashes, so a version row proves no exact historical byte
    sequence. The manifest protects current replay bytes only; keep PRECHECK,
    VERIFY and the exported schema evidence with the release record.

    The three trigram replay repairs are `038_search_items_rpc.sql`,
    `060_search_items_fuzzy_listing_type.sql`, and
    `062_search_posts_fuzzy.sql`: clean Supabase branches can have `pg_trgm`
    preinstalled in `extensions`, so every historical trigram search-function
    replacement must fix its search path to `pg_catalog, public, extensions`.
    Preserve all three pre-repair snapshots alongside the 014 and 19151729
    archives; do not rewrite any hosted ledger row to claim the repaired bytes
    ran there.

    Continue in strict order with
    `PRECHECK_20260722080918_optimize_auth_rls_initplans.sql`, migration
    `20260722080918`, and its VERIFY. The exact 31-policy set, 26 PUBLIC/five
    authenticated role split, commands, and normalized expressions must remain
    unchanged except for `(SELECT auth.uid())`; any target drift is a stop
    condition. Run its real-role REGRESSION only in disposable local/staging.

    Then run `PRECHECK_20260722081137_relocate_pg_trgm_to_extensions.sql`,
    apply `20260722081137`, and run its VERIFY. Supabase may retain
    `supabase_admin` as the managed extension owner; lack of role membership is
    not itself a failure because the supported relocatable-extension path is
    enforced by the exact `ALTER EXTENSION` operation. Stop unless `pg_trgm` is
    relocatable, the target schema is `extensions`, both search RPCs are
    SECURITY INVOKER with the fixed path, and all four trigram GIN indexes are
    valid/ready. Execute both searches and the index regression only in
    disposable local/staging, never production.

    Last, run
    `PRECHECK_20260722081141_harden_authenticated_function_surface.sql`, apply
    `20260722081141`, and run its VERIFY. The shipped client must already use
    the expected-user/expected-suspension signatures, or the release owner must
    have separately confirmed there are no supported users to preserve. The
    global PUBLIC default revoke and public-schema anon/authenticated/
    service_role revoke are both required; a schema-only revoke cannot undo
    PostgreSQL's global function default. The 18 remaining authenticated
    SECURITY DEFINER RPC warnings are an intentional, exact allowlist: each is
    postgres-owned, fixed to `pg_catalog`, authenticated-only and required to
    cross a reviewed table/RLS boundary. Preserve the VERIFY evidence and
    suppress those advisor findings only against that exact allowlist; do not
    convert them to invoker or broaden direct table grants merely to make the
    advisor green. Run the future-function ACL probe only in disposable
    local/staging, never production.

    Exercise token expiry/revocation, owner-only issuance from authoritative
    profile snapshots, case/approval/idempotency replay, outcome-unknown
    recovery, direct token-write concurrency and the three-role allow/deny
    matrix before publishing the administrator UI/API.
14. Roll the 2026-08-01 privacy version in three explicit phases; never publish
    the new legal/re-consent bundle before its backend acceptance exists:

    - **Expand first:** after exact-target PRECHECK and isolated staging replay,
      apply and verify
      `20260801082650_advance_privacy_consent_for_first_release_auth_matrix.sql`.
      During this bounded rolling window, the RPC accepts only exact 2026-07-18
      and 2026-08-01; an old client cannot downgrade or refresh an 08-01 row.
    - **Deploy second:** publish the matching H5/mp/legal/re-consent bundle from
      one immutable commit. Verify old/new bundle × old/new consent, new account,
      re-consent, account switch and rollback paths before promotion.
    - **Contract later:** only after the release owner proves the old bundle is
      no longer served or supported (including the mini-program minimum-version
      boundary), add a new forward migration that accepts only 2026-08-01. Do
      not put that contraction in the same migration batch as the expansion.

    Then run the complete browser, two-account, administrator, provider and
    real-device matrix and monitor 401/403/409/429/5xx, Auth refresh, Realtime,
    Storage, cron, Sentry and Supabase Advisors through the observation window.
15. Historical DB239-S1/S2 approval record: release `20260808040313` as two separate staging gates before considering
    production. DB239-S1 is function installation only; DB239-S2 is the later
    protected-account behavior smoke. Never combine them with historical-data
    cleanup or Auth-session retention work.

    For DB239-S1, the only approved hosted target is the disposable
    `staging-smoke` project ref `hygkwxugskijadgfisji`. Freeze one remote
    candidate commit and a Gate 0 artifact containing the exact SHA-256 of the
    PRECHECK, migration and VERIFY. Pause protected smoke and any browser that
    may call `record_fingerprint`. Immediately before apply, run
    `PRECHECK_20260808040313_evict_oldest_device_fingerprint_instead_of_failing.sql`
    through a read-only connection and stop unless the reviewed staging census
    still shows the target migration absent, the exact predecessor function and
    ACL, zero over-cap profiles, 20 fingerprint rows on one synthetic profile,
    four Auth users and 20 Auth-session rows. Preserve the returned fingerprint,
    profile and Auth-session row-set digests.

    Apply the exact timestamped migration once through Supabase's official
    ledger-aware migrations endpoint using the exact name
    `20260808040313_evict_oldest_device_fingerprint_instead_of_failing`. Do not
    use raw `psql`, `db push`, dashboard SQL or a hand-written ledger row. The
    migration acquires a bounded table lock and replaces only
    `public.record_fingerprint(text,text)` plus its owner, ACL and comment. It
    must perform zero DML against existing fingerprints, profiles, Auth users or
    Auth sessions. Any target with more than 20 fingerprints for one profile is
    an expected fail-closed result and requires a different data operation.

    After a successful endpoint response, use an independent read-only
    connection to run the exact VERIFY. Require one valid hosted ledger row,
    target function MD5 `2dad1c8a6d06046f5588f571cfb4cd3e`, exact owner/
    SECURITY DEFINER/search-path/ACL/comment, no overload, zero over-cap
    profiles, and pre/post equality of all three counts and row-set digests.
    Stop at DB239-S1; do not run the full SQL REGRESSION on hosted databases
    because its rolled-back inserts still advance a `bigserial` sequence.

    Supabase's
    [official migrations endpoint](https://supabase.com/docs/guides/integrations/supabase-for-platforms#make-database-changes)
    promises transactional rollback on migration failure. If it returns an
    explicit failure, only run a fresh read-only census and stop; the approval
    is consumed and there is no retry.
    If the response is lost or ambiguous, determine the ledger/function/data
    state read-only and stop. If the endpoint reports success but VERIFY fails,
    do not delete or edit the ledger and do not automatically restore the old
    function. Preserve evidence, design a state-specific RECOVER package, and
    obtain a new exact approval. DB239-S2 may run the protected staging smoke
    only under its own approval after DB239-S1 independently verifies.

    At the time of DB239-S1 approval, production project ref
    `lfhvgprfphyfvhidegum` was out of scope and known over-cap. This paragraph is
    retained as historical scope evidence, not current production state. The
    168-to-20 retention decision and Auth-session governance remained separate;
    neither could be changed merely to make smoke green. Direct service-role
    writes were also forbidden because they did not participate in the RPC's
    per-profile advisory lock.
16. Release the DB239 fingerprint-churn forward fix only as two distinct,
    ledger-aware migrations. Staging and production each need their own exact
    approval; passing one target never authorizes the other.

    First stop every operator-controlled browser/smoke fingerprint call and
    freeze every known service/admin script or Dashboard operation that can
    write fingerprints or the related profile pointer. This is an operational
    freeze, not a claim that an already-distributed browser or mini-program can
    be remotely recalled before cutover. Bind the sole operator, credential
    inventory and frozen writers in the target-specific approval artifact.

    Run `PRECHECK_20260811140018_bound_device_fingerprint_churn.sql` read-only
    immediately before apply, preserve its protected-data digests and sequence,
    and take a separate pre-apply snapshot with `active_rpc_rows = 0` and
    `matching_advisory_rows = 0`. Then apply
    `20260811140018_bound_device_fingerprint_churn.sql` once through the official
    ledger-aware endpoint. Never use raw `psql`, autocommit fragments, `db push`,
    or a hand-written ledger row. The bridge commit—not the operational freeze
    attestation—is the authoritative server-side pause point for authenticated
    RPC physical writes. A predecessor call that raced before that commit may
    still finish its previously valid write; the independent bridge VERIFY must
    therefore reproduce the fresh protected-data digests and sequence exactly.
    Any drift, failure or ambiguous response requires immediate HOLD and
    read-only ledger/function classification. If the bridge committed, preserve
    it as the safe HOLD state; do not retry, roll it back or continue to the
    final migration.

    While this temporary bridge is installed, recent same-hash calls remain
    no-op and would-be physical writes intentionally return 429. Keep the known
    service/admin direct-write freeze in force and do not run protected smoke.

    Wait at least 65 seconds after bridge commit. Run
    `PRECHECK_20260811143207_install_device_fingerprint_churn_limiter.sql` twice,
    at least five seconds apart. Both snapshots must report
    `bridge_age_seconds >= 65`, `active_rpc_rows = 0`, and
    `matching_advisory_rows = 0`. Both snapshots must also reproduce the fresh
    fingerprint, profile and Auth-session digests plus fingerprint sequence;
    keep the known direct writers frozen throughout. Apply
    `20260811143207_install_device_fingerprint_churn_limiter.sql` once through
    the official endpoint, then run its independent VERIFY. Require bridge MD5
    `36b7cda577e25ba6fb36c46a7557b496` before final apply, final MD5
    `236e5532c22d63f9a0336e38fc381c82` after it, exact ledger identities, bounded
    private limiter shape/ACL, zero over-cap profiles, unchanged protected data
    digests and sequence, and absence of the single-use cutover table. Only
    after this independent VERIFY may the operator-controlled callers and
    direct writers resume. A normal login, profile timestamp change or other
    apparently benign digest drift is still a HOLD, not a waiver.

    The embedded final migration has one exact-empty data-plane fast path,
    intended so a newly-created Preview database can apply the full migration
    history sequentially. It may bypass bridge age only when the bridge time is
    not in the future and Auth users, identities, sessions, refresh tokens,
    profiles, and fingerprints are all exactly empty. Supabase seeds only after
    migration replay and this repository has no seed file. The SQL proves the
    empty state, not Preview provenance; an existing or used branch does not
    qualify merely by name. The hosted companion PRECHECK has no such path, so
    any target with a row in one of those six tables must use the real
    65-second wait and both five-second-separated drain snapshots.

    Final behavior is fail-fast, not queued: exact PT429 deferrals are not
    retried; at most one physical write/profile/five minutes and five new
    hashes/rolling 24 hours are accepted; 20-to-20 rewrites the deterministic
    LRU row in place without advancing the sequence. Hosted REGRESSION and
    LOCAL_BOOTSTRAP are forbidden. After staging VERIFY, run only the reviewed
    fast-429 canary before resuming normal smoke. Production gets census/VERIFY,
    never a burst test. Any explicit failure or ambiguous response means
    read-only classification and stop—no retry, ledger edit, or automatic
    rollback. If either function body changes before freeze, update every MD5,
    migration manifest entry, and approval artifact before proceeding.
17. Clean prior disposable audit accounts and their objects only through the
    verified durable deletion/admin path. Do not edit Supabase Auth or Storage
    internal tables directly. Disable legacy keys, old Realtime public access,
    or any guarded RPC overload not explicitly retired by `20260722081141`
    only in a later release after adoption is proven.

---

## Launch operations (beta)

> A campus beta is small. This is the minimum to not get surprised — not an
> enterprise on-call rota.

### Launch day — in order (one page)

The reference sections elsewhere are organized by topic; this is the **sequence**.
Top to bottom; each step links to its detail.

1. **Env vars** scoped on Vercel per [ENV_CHECKLIST pre-launch](ENV_CHECKLIST.md#pre-launch-checklist-fall-2026-beta). Production privileged secrets exist only in Production; trusted Preview uses isolated staging resources and a reviewed ref/custom environment; arbitrary PR previews receive no privileged secrets. The two matching-environment `VITE_*` Supabase vars are non-negotiable (white screen without).
2. **Supabase dashboard** (Auth) — all four were read off the dashboard on
   2026-08-14 and are already correct; re-check rather than re-apply:
   - Site URL **and** Redirect URLs use the **`www` host**
     (`https://www.illinimarket.com`). The apex 308-redirects to `www`, so
     `window.location.origin` — what the app sends as `redirectTo` — is always
     the `www` form. An apex-only allow-list makes Supabase discard the app's
     return route and fall back to Site URL.
   - Email confirmation **ON**; password policy at least 8 characters with
     upper/lower/digit/symbol. Production already shows leaked-password (HIBP)
     protection as ENABLED on Auth → Attack Protection, and the Security Advisor
     no longer reports it. For any new or rebuilt environment you must still
     enable leaked-password (HIBP) protection there; never leave that Security
     Advisor finding open as an accepted risk.
   - **Reset Password** and **Confirm sign up** email templates both carry the
     **6-digit code**, not a link, **and Email OTP length = 6** (Auth →
     Providers → Email). Both app screens are typed-code screens
     (`pages/login/index.vue` calls `verifyOtp({ type: 'signup' })`), so a
     link-only template dead-ends the flow.
3. **Migrations reconciled** — export the production ledger and actual object
   definitions, resolve the documented 014/015 collision and dashboard-applied
   drift, run every release PRECHECK, then deploy only the reviewed timestamped
   candidate set. Spot-check exact function signatures and role privileges;
   the presence of a file in `migrations/` is not proof it is deployed.
4. **Admin token** — mint ≥ 1 ([Admin token mint](#admin-token-mint)); store in a password manager.
5. **Sentry alert rule** — [create it once](#creating-the-alert-rule-do-this-once-before-launch).
6. **Seed content** — ≥ a dozen real listings across the main categories. An empty market reads as dead.
7. **Device verification** — run [QA_DEVICE_CHECKLIST](docs/QA_DEVICE_CHECKLIST.md) (esp. §7: QA6 + motion) on a real iPhone / iPad / Mac + two accounts. CI cannot catch keyboard, realtime, or desktop-layout regressions.
8. **Post-deploy diagnostic** — [ENV_CHECKLIST diagnostic](ENV_CHECKLIST.md#diagnostic): app 200, admin 200, Sentry receiving events tagged with the deploy SHA.
9. **Invite the first small cohort**, then run the [daily week-1](#daily-during-week-1) loop. **`DIGEST_LIVE` is `true` in production and nothing sets `MEETUP_LIVE` yet, so meetup mail is riding that fallback.** If you want the daily digest off during the beta, set `MEETUP_LIVE=true` **first**, redeploy, and only then clear `DIGEST_LIVE` — clearing it on its own leaves meetup mail inert (`api/meetup-notify.js:52` — `if (!TEST_EMAIL && !LIVE) return json({ skipped: 'inert' })`), which means people stop being told their meetup was accepted and nothing anywhere reports it. Returned meetup mail is sent only while `DIGEST_LIVE=true` and only within the digest's seven-day window; while the digest is off, explicitly refused meetup mail is not resent automatically.

### Historical first-cohort checklist (August snapshots)

The dated counts and findings below are historical evidence, not live incident
status. Reconcile them with the release owner's current checklist before action;
do not repeat old removals, credential changes or seeding assumptions without
checking current state. Current feature scope is in
[`docs/release/2026-09-17-current-scope.md`](docs/release/2026-09-17-current-scope.md).

- [ ] Run the pre-launch checklist in `ENV_CHECKLIST.md` (env vars + Supabase auth + reset test).
- [x] Admin token: production already holds **two unrevoked `owner` tokens** plus three unrevoked `operator` tokens (counted in `public.admin_tokens` on 2026-08-14). Earlier revisions of this file said production had no Owner and needed a break-glass bootstrap; that is stale. Confirm one of the two owner tokens is actually in your password manager and can still authenticate — an owner row you cannot present is not an owner.
- [x] [Sentry alert rules](#creating-the-alert-rule-do-this-once-before-launch) exist and fire. Counted in `ericxu/javascript-vue` on 2026-08-14: three enabled issue rules, two of them scoped to `environment: production` with an Email action, and both last triggered 2026-08-13. Earlier revisions said nobody was notified; that is stale. What is still worth doing is narrowing the noise — see the note under the alert-rule section.
- [ ] `RESEND_WEBHOOK_SECRET` on Vercel + redeploy. The Resend endpoint already exists and is Enabled (`https://www.illinimarket.com/api/resend-webhook`, listening on bounced/complained + 3 more), but the secret was never copied into Vercel, so the handler answers **503** and every bounce/complaint report is dropped. Verified 503 on the live deploy 2026-08-14.
- [ ] **Take down the personal content before anyone is invited.** Two production rows carry photographs of an identifiable child and one of them also carries a residential address, and neither is behind a login: `robots.txt` is `Allow: /` and deliberately invites crawlers to the share endpoints, `/share/<id>` answers 200 with an `og:image` pointing straight at the photo, that page carries no `noindex`, and the file itself sits in a public storage bucket that needs no session. Verified on the live site 2026-08-29.
  - post `eb00eedf-67f8-4849-b4e3-d92d7ce1db33` — "young xgy", 4 images
  - item `4480d237-f5e8-4db4-b738-8dacef19ea3d` — 9 images, and the address in its location field
  - Two plaza posts are prompt-injection test strings, and they are the first thing on the Plaza tab.
  This is a different problem from the seeding item below. Seeding is about the feed looking dead; this is about what is already public, and it does not wait for the beta.
- [ ] Decide what to do about the four accounts that show the Illini badge with nothing behind it — `public.profiles` has 4 rows with `is_illini_verified = true` while `public.illini_verifications` is empty (2026-08-29). The badge cannot be forged: `anon` and `authenticated` hold only `SELECT` on that column and `guard_illini_verify_columns` is a second gate, so these are development residue rather than a hole. It still spends the trust signal the beta depends on.
- [ ] Seed the marketplace so the first visitor doesn't hit an empty feed — a dozen real listings across the main categories. An empty market reads as dead. As of 2026-08-14 all 14 production items are test junk (`sdfkjl`, `Vhshb`, a $1,000,000 onsen filed under `housing`), 6 of the 13 active ones have no image at all, and the share card for `E2E QA Desk Lamp 1146` renders the description "Please ignore." to anyone it is forwarded to.

### Daily during week 1

- [ ] Sentry: any new issue since yesterday? (the alert pings you; this is the backstop.)
- [ ] Admin dashboard → Reports: clear the abuse/spam queue.
- [ ] If the digest is live: Vercel → Cron → confirm the 23:00 UTC run was green.

### If it breaks

- App down / bad deploy → [Deploy rollback](#deploy-rollback) (Vercel: promote the last green deploy — alias flip, no rebuild).
- A user reports a broken account → [user repair](#a-specific-user-reports-their-account-is-broken).
- Spam spike → suspend via the admin dashboard; the reason lands in `admin_audit_log`.

### Rollout shape

Beta cohort first (a known, friendly group), then widen. There's **no code flag**
to flip — any signup can use the app, so "beta" is simply how many people you've
told. Keep it small until week-1 reports are quiet, then widen by one invite batch
at a time.

## Updates to this file

This file is committed (unlike `_ai_notes/`) because everyone on call
needs the same words. When you update a procedure:
- One commit per section if possible.
- Title prefix: `docs(runbook): …`
- If you used a procedure during an incident and found it wrong/missing,
  update it the next day while the experience is fresh.
