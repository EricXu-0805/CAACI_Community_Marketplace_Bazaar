# npm audit triage

Refreshed 2026-10-05 UTC using Node 22.23.3 and npm 11.21.0. The current
status is dated 2026-12-31; the sections after it are earlier records.

## Status 2026-12-31, fourth change

GHSA-25qv-j4h4-x525 and GHSA-8862-65x6-997w (`ws` 8.0.0 to 8.23.3, high: frames
or compressed messages that keep a receiver busy) and GHSA-w4g8-mp59-hhc3
(`glob` 9.2.0 to 15.0.13, low: a filter for directories passed over for literal
paths) were published on December 31 UTC. GitHub lists them for this lock;
`npm audit` did not know them yet when this was written. `ws` moves from 8.23.2
to 8.23.4 and `glob` from 15.0.5 to 15.0.14, the first fixed releases; that
`glob` asks for `minimatch` 11.0.26, which moves from 11.0.25. Where these
packages run has not changed since the entries below. H5 and WeChat builds made
before and after the change are byte-for-byte identical.

## Status 2026-12-31, third change

GHSA-ph72-6qx5-m2gq (`glob` 10.4.0 to 15.0.4, moderate: with
`includeChildMatches: false`, which the plugin never sets, a directory name with
pattern characters makes an ignore pattern leak children or hide siblings)
reached `npm audit` on December 30 UTC and turned the audit on main red. The 14
line has no fixed release, so the override under `@sentry/bundler-plugin-core`
moves from 14.0.9 to 15.0.5, the first fixed one. Version 15 needs Node 20, or 22
and later, drops the stream functions and with them `minipass`; the plugin calls only
`glob()`. For the two patterns of the source map upload both versions return the
same files, and H5 and WeChat builds made before and after the change are
byte-for-byte identical.

## Status 2026-12-31, second change

Three advisories were published on December 30 UTC between 21:04 and 21:11:
GHSA-rx28-c24h-x234 (`ws`, high: memory held back by small messages),
GHSA-c2rc-mfgr-7g6v and GHSA-hp5p-9wvv-f553 (`glob` 14, moderate: an ignore
pattern passed over). GitHub lists all three for this lock; `npm audit` did not
know them yet when this was written, so the gate was still green. `ws` moves
from 8.23.0 to 8.23.2 and `glob` under `@sentry/bundler-plugin-core` from 14.0.6
to 14.0.9, the first releases with every fix. The website does not carry `ws`:
a browser brings its own socket. `glob` runs while the app is being built, and
only when source maps are uploaded. H5 and WeChat builds made before and after
the change are byte-for-byte identical.

## Status 2026-12-31

GHSA-p9q2-3w37-w9wr (`minimatch` 11, moderate: superlinear compile time) was
published on December 30 UTC and turns the audit on main red. The override under
`@sentry/bundler-plugin-core` moves from 11.0.10 to 11.0.25, the first fixed
release. It asks for `brace-expansion` 5.1.6 or later, so that override moves
from 5.0.12 to 5.1.6; `minimatch` is its only dependent here. Neither runs in a
build: the one dependent of `minimatch`, `glob` 14.0.6, carries its own, older
copy in the files it loads. H5 and WeChat builds made before and after the change are
byte-for-byte identical, and the gate's `npm audit` (npm 11) reports 0
vulnerabilities on December 30 UTC.

## Status 2026-12-23

GHSA-67xj-gfww-g738 (`postcss-selector-parser`, moderate: quadratic selector
parsing) was published on December 22 UTC and turned the audit on main red. The
override and the compiler adapter's pinned parser move together from 7.1.6 to
7.1.8, the first fixed 7.x release, which also drops the `cssesc` dependency.
The parser runs only while the app is being built. H5 and WeChat builds made
before and after the change are byte-for-byte identical, and the gate's
`npm audit` (npm 11) reports 0 vulnerabilities on December 23 UTC.

## Status 2026-11-20 (updated 2026-12-07)

- Route B is complete. The app installs the locally rebuilt vite 6.4.6
  archive `app/vendor/source-builds/vite-6.4.6-local.55927b45dd34273c.tgz`
  through `file:` in `app/package.json`. It retains the bounded braces
  backport; see the [maintenance contract](../app/build-compat/source-builds/README.md).
- The November 27 baseline reported zero audit findings. The December 7
  baseline reports 10 (1 low, 5 moderate, 4 high), including findings under
  `@intlify`, `minimatch`, `terser` and `ws`. That registry result supersedes
  the earlier zero count; dependency versions have not been changed here.
- Since then, six overrides in `app/package.json` clear the four advisory IDs
  in the December 7 report: GHSA-786j-gfwp-vhm5 (`@intlify/core-base`,
  `@intlify/message-compiler` and `@intlify/shared` 11.4.19 to 11.4.22),
  GHSA-37g9-w4hg-h9qr (`ws` 8.21.1 to 8.23.0), GHSA-6jpm-p5cq-9q44 (`terser`
  pinned to 5.51.3, from 5.46.1) and GHSA-3924-r96c-gp9w (`minimatch` under
  `@sentry/bundler-plugin-core` 11.0.8 to 11.0.10). With them the gate's
  `npm audit` (npm 11) reports 0 vulnerabilities on December 8 UTC.
- The December 7 report does not contain GHSA-8g5g-mxqh-grgj. The CI
  exception for that Vite advisory is therefore unused. Its December 13
  expiry cannot itself make this dependency tree fail; the other reported
  moderate and high findings remain subject to the normal audit gate.
- The 2026-10-05 snapshot below is historical.

## Historical 2026-10-05 snapshot

| Audit view | Low | Moderate | High | Critical | Total |
|---|---:|---:|---:|---:|---:|
| Complete dependency tree, 2026-10-05 | 0 | 0 | 0 | 0 | 0 |

The independent braces chain was replaced by bounded first-party glob/watch
adapters with their real package identities exposed to npm audit. Vite 6.4.3
and Rollup 4.60.2 now use integrity-pinned local archives rebuilt from official
source with a bounded braces backport. Their upstream package names, versions,
licenses and native optional dependencies are retained. These are locally
maintained builds, not official upstream patched releases. No advisory is
excluded and the moderate-severity threshold is unchanged.

The registry still lists braces 3.0.3 and no official patched release for
GHSA-vfj7-8cjw-p6xm. Audit does not inspect private bundled source: all three
embedded copies therefore have separate source, generated-byte, ordinary
compatibility and actual watcher validation. See the
[maintenance contract](../app/build-compat/source-builds/README.md) and
[archive manifests](../app/vendor/source-builds/manifest.json).

The integrated local gates passed: 1,677 boundary tests, zero failures and one
existing optional artifact-inventory skip; type-check; H5/Weixin builds and
artifact scans; and 32 compiled-browser checks. Five existing peer-version
conflicts remain, so `npm ls --all` is not clean. A zero audit is dated registry
evidence, not a claim that every possible denial of service or application
vulnerability is fixed. Repeat the gates after dependency changes and bind
release evidence to the actual commit and deployment.

## Historical October 3 candidate

The following findings describe the earlier lock and unmodified embedded
copies. They are preserved as history, superseded by the October 5 candidate.

| Audit view | Low | Moderate | High | Critical | Total |
|---|---:|---:|---:|---:|---:|
| Complete dependency tree, 2026-10-03 | 0 | 0 | 32 | 0 | 32 |

The 32 affected dependency nodes share one root advisory:
[braces GHSA-vfj7-8cjw-p6xm](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm),
affecting versions through 3.0.3. The registry's latest braces remains 3.0.3,
and the advisory lists no patched release. The existing moderate-severity
audit gate therefore remains a release blocker. This is not 32 distinct
vulnerabilities or proof of browser/runtime exploitation.

Update the existing brace-expansion override from 5.0.9 to the official
5.0.12 patch. It addresses the new
[quadratic rewrite](https://github.com/advisories/GHSA-q2hr-2g5m-vwhr),
[nested brace](https://github.com/advisories/GHSA-qhr7-859c-m2p7), and
[comma parser](https://github.com/advisories/GHSA-6j4f-fj2g-mc7p) advisories.
The lockfile update changes only that package. Full-tree audit still fails on
braces after this update; do not suppress it, downgrade DCloud, or use
`npm audit fix --force` to manufacture a passing release.

[Upstream braces PR #72](https://github.com/micromatch/braces/pull/72) is an
unmerged proposal, not an official package release. Any local patch requires
independent validation of string and AST entry points, ordinary glob behavior,
and compiler bundles that contain their own copy. A package override alone
does not establish that Vite/Rollup's bundled code is fixed. No local fork or
advisory exclusion was included in that October 3 candidate.

At 17:49 UTC on October 3, upstream PR #72 had advanced to
`28d440b5dd449dbf1fe6f3506cf94ecca4d02660`, still unmerged and unreleased.
Independent bounded comparisons confirm its new parent-cycle rejection and
restore the five previously failing `escapeInvalid` samples. A deliberately
malformed direct AST with a self-referencing value array still overflows the
expansion stack; this is not evidence of a normal string-glob exploit path.
The complete unpublished branch also changes parser output relative to 3.0.3.
These findings supersede the earlier candidate-specific failures; they do not
change the advisory or justify adopting an unpublished fork.

These are registry-advisory results for this lockfile, not a claim that the
application has no exploitable bugs. Re-run them after dependency changes and
on the weekly schedule. The release receipt must bind the result to the actual
main SHA and deployment.

## Historical September release follow-up

The 2026-09-06 Node 22.23.2/npm 11 scan reported zero findings for both the
complete tree and `--omit=dev`. That was a dated result, superseded by the
October advisory state above.

Main's production-labelled scan found 27 low-severity dependency nodes, all
from postcss-selector-parser. Updating that parser removed them. A separate
full-tree scan then exposed 4 moderate and 2 high nodes hidden by `--omit=dev`:
qs and brace-expansion plus their dependents. Those then-known advisories were
patched in the September candidate.

| Package | Previous | Selected patch | Advisory |
|---|---|---|---|
| postcss-selector-parser, major 6 | 6.1.2 | 6.1.3 | [GHSA-w9m9-85wc-3x92](https://github.com/advisories/GHSA-w9m9-85wc-3x92) |
| postcss-selector-parser, major 7 | 7.1.1 | 7.1.3 | Same advisory |
| brace-expansion | 5.0.7 | 5.0.9 | [GHSA-rgw5-rvv9-x895](https://github.com/advisories/GHSA-rgw5-rvv9-x895) |
| qs | 6.15.3 | 6.16.0 | [GHSA-4mjr-xmp4-gh2g](https://github.com/advisories/GHSA-4mjr-xmp4-gh2g), [GHSA-x5fp-wj9c-mxmx](https://github.com/advisories/GHSA-x5fp-wj9c-mxmx) |

Scoped overrides retain both parser major versions and the existing uni-app
release. No forced DCloud downgrade or blanket `npm audit fix --force` was
used. That September update changed four package versions across five nodes.
Use clean installation, type-check, both builds, boundary tests and browser
regression together to verify compatibility; an audit result alone is not a
functional acceptance result.

## Build and runtime exposure

DCloud declares some compiler tools as ordinary dependencies. Conversely,
`--omit=dev` excludes some build/dev-server risks. Neither dependency label is
a reliable browser reachability classification. Vercel runs the build tools,
then serves compiled H5 assets; the local Vite and Express development servers
are not deployed as the public application server.

Keep the existing development boundary: loopback binding, strict port, denied
cross-site Origin/Referer/Fetch-Site requests and disabled open-in-editor route.
Do not expose development servers through public tunnels. The build artifact
scanner continues to reject privileged keys, source maps and removed native
image-decoder material in public assets.

## CI and operations

- Node remains 22.x; the npm 11 audit client uses the registry bulk-advisory
  endpoint. Updating the audit client does not change the application runtime.
- Install using `npm ci --legacy-peer-deps` and the committed lockfile.
- CI now audits **production and build dependencies together**, with a
  moderate severity failure threshold. It runs on main, scheduled checks and
  dependency-changing PRs. Deterministic tests always run independently.
- Registry failures remain failures, with bounded retries only for connection
  errors/timeouts. Real advisories fail immediately; no severity downgrade or
  ignore rule was added.
- Current low findings are also zero. Review new low advisories by reachability
  and fix availability instead of assuming the CI threshold settles them.
- Preserve the existing license inventory and executable license-boundary
  checks; dependency upgrades must not introduce undocumented licenses.

## Software-license boundary

The 2026-07-19 lockfile inventory covers the full locked package graph. Three legacy
transitives omit a `package.json` license field, but their bundled files provide
exact MIT (`dom-walk`, `exif-parser`) or Apache-2.0 (`qrcode-terminal`)
evidence. The release-candidate production-dependency graph now has no
dependency declaring a copyleft or source-available license. The former H5
fallback decoder was removed; H5 keeps native HEIC decoding and rejects
unsupported browsers explicitly instead of uploading original HEIC bytes or
distributing a decoder.

`scripts/license-boundary.test.mjs` makes this inventory drift visible: a new
missing SPDX field or a new copyleft/source-available license fails the
deterministic boundary suite until it receives an exact version review. This
is a change-control guard, not legal advice.
