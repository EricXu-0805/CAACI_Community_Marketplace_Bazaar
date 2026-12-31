# Background work and moderation media recovery

Apply `20260905212134_durable_background_jobs.sql` after its PRECHECK, run its
VERIFY, then deploy the matching API. The migration replaces both listing
INSERT fanouts with one transactional outbox event. It also inventories photos
on already-hidden items/posts, so inspect the PRECHECK counts before choosing a
production maintenance window. No migration schedules a hosted database job.

`GET /api/background-jobs` requires the dedicated server `CRON_SECRET` and the
same deployment/database identity gate as other privileged routes. Vercel runs
this route every minute **on production deployments**. Protected Previews need
explicit, bounded authenticated invocations during acceptance. A Preview manual
pass is not evidence that production scheduling works. Verify the account's
cron plan supports this frequency and retain actual scheduler run receipts.

Each invocation processes up to three media objects and 100 listing batches
of at most 200 source recipients, with a 25-second total deadline and bounded
upstream reads. PostgreSQL locks each listing job with SKIP LOCKED; cursor,
notification insert, and saved-search throttle commit together. Users can still
block a seller after enqueueing: every batch checks both block directions and
current listing/seller visibility. The existing restrictive notification read
policy and email privacy checks remain active. Follows/searches created after
publication do not receive the older listing's alert.

A status change to item `deleted` or post `hidden` captures each image in the
same transaction. Storage moves still run immediately during a moderation API
request. If that request dies or a move fails, the independent task retries.
Each object has a two-minute lease. A successful move also queues an exact-path
CDN purge; a failed purge stays retryable. Failed moves back off from 60 seconds to one
hour; ten failures leave a durable `failed` record and cause worker HTTP 503.
Expired or superseded leases cannot acknowledge a later worker's result.
Restored content cancels unclaimed cleanup. A manual restore while a worker is
already moving a photo requires coordinated restoration from the private
`moderation-evidence` bucket; there is no transactional cross-service undo.

The worker accepts only this project's public item-image URLs in the original
author's own upload folder. Foreign origins, another owner's folder and path
traversals are cancelled without touching Storage. A missing source is treated
as already removed, including Storage's actual HTTP 400 / `NoSuchKey` response.
This proves origin removal and accepted CDN invalidation, not immediate global
cache disappearance or that an earlier external deletion preserved a private
copy. Hosted acceptance on 2026-09-05 reproduced a cached 200 after a committed
move; later public reads returned 400 while both evidence objects existed in
the private bucket. The scoped purge API returned 200 on staging. Per
[Supabase's cache documentation](https://supabase.com/docs/guides/storage/cdn/purge-cdn-cache),
invalidation propagation may take 60 seconds and cannot revoke browser caches.
The moderator sees that distinction. New app uploads use a 60-second browser
TTL; existing uploads retain their prior TTL. A move never becomes a bulk delete. Database job receipts expire
after 30 days; private evidence objects follow the separate content/privacy
retention procedure and are not erased by this worker.

Monitor `listing_pending`, `listing_oldest_seconds`, `media_pending` and
`media_failed` in the authenticated response. A growing oldest age, any failed
media, repeated HTTP 503, or absence of scheduled runs needs operator action.
A listing job waits up to ten minutes for its listing's English translation
before saved searches are matched, so a pending job whose age stays under 600
seconds is normal; only an age above that needs operator action.
Worker failures record the failing RPC operation, a fixed error category and
progress counts in runtime logs and, when configured, Sentry. For example,
`provider_timeout` distinguishes an upstream timeout from `backlog_invalid`.
Arbitrary provider messages, object paths, account IDs and credentials are
excluded. Media retries log only aggregate retry/failed counts. Inspect these
diagnostics alongside queue age and the next scheduled run; a recovered queue
does not retroactively prove every notification was delivered. The HTTP error
response remains generic and the retry/lease behavior is unchanged.
Do not treat missing Sentry
configuration as monitoring coverage. For a failed media job, an authorized
database operator reviews the exact object/reference and resolves the Storage
error first, then resets **only that reviewed job ID** to `state='pending'`,
`attempts=0`, `due_at=clock_timestamp()`, with lease fields cleared. Record the
case and retry receipt; never reset all jobs or grant clients private-table
access. Preserve the source/evidence objects while investigating.

Automatic translation, when enabled, keeps its own two queues, and a failed
translation does not fail the run. A listing, post or comment whose English
translation fails six times stays queued as failed: the worker does not claim
it again, and a run that reads that queue counts it in `translation_failed`
(listings) or `public_translation_failed` (posts and comments) and logs the
count. Only the run that starts in the first minute of a UTC hour sends the
Sentry alert, `listing translation needs attention` or
`public translation needs attention`, and that run reads both queues even when
it has no time left to translate. If that run does not happen, or stops before
the translation step, the alert waits for the next hour, so an hour without an
alert does not prove that nothing has failed. Editing the source text requeues
its job; hiding or deleting the content removes it. Otherwise an authorized
database operator reads the exact listing, post or comment and the job's
`last_failure` first, then resets **only that reviewed row** of
`translation_private.listing_jobs` (by `item_id`) or
`translation_private.public_content_jobs` (by `kind` and `content_id`) to
`attempts=0`, `available_at=clock_timestamp()`, with `lease` and `lease_until`
cleared and `revision` unchanged. Record the case and the outcome of the next
runs; never reset every failed row or grant clients private-table access. A
row that fails six more times needs its text or the provider looked at, not
another reset.

When `REPORT_ALERT_TO` is set, each run first mails the people on duty about
what was reported for the first time in the last 15 minutes (one mail each for
the two newest, or one for all when more than ten), counts the accepted
requests in `report_alerts`, and never fails the run for it: a mail that does
not go out raises the Sentry alert `report alert failed`. After the mail for
all has gone out, once fewer than eleven targets are left, the mails go out per
target again.

A post or comment of more than 400 characters is normally translated in parts
that are requested at the same time, and one failed part fails the whole try.
Each failed try logs one fixed reason, also returned as `public_translation_reason`:
`timeout` (no answer within the limit), `http_<status>` (an HTTP error;
`http_0` is a request without a usable HTTP answer), `malformed` (not the
expected JSON), `cut` (the model stopped early), `empty`, `foreign_left`
(Chinese, Japanese or Korean characters left, also after a second request when
one was made) or `too_long` (over 8,000 characters or 32,000 bytes). The job
itself keeps `provider_unavailable` for the first two and `invalid_translation`
for the others. When `finish_public_content_translation` saves the English text,
the database checks its length, invisible characters and words again. A refusal
there is stored as `invalid_translation` too, and the log cannot show it.

The digest now stores its user scan cursor before profile/provider processing.
Opted-out users and mail errors keep their rows unemailed but cannot pin every
run to the first 200 users. Cursor writes use compare-and-set; notification
delivery claims still provide send idempotency. The existing daily schedule,
200-user cap, seven-day lookback and email enablement gates remain in effect.
This is a fairness fix, **not sufficient email capacity for thousands of daily
recipients**. Before expanding that audience, agree on per-user send frequency,
add a per-user frequency gate, and measure a more frequent worker schedule and
provider limits. Do not simply increase parallel email sends or enable live
email in staging.

The isolated PostgreSQL regression is
`scripts/durable-background-jobs.test.mjs`. It covers rollbacks, eight concurrent
workers, late blocks, 10,000 followers, claim expiry, re-hide, storage retry
exhaustion, cross-role access, and bounded receipt retention. API regressions
exercise malformed/hostile provider responses and fixed request bounds.
