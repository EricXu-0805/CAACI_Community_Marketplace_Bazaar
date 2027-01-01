#!/usr/bin/env bash
# install-ci-browsers.sh <browser>... , run in app/: Playwright's browsers and the Ubuntu packages they need.
# It takes about a minute. When a package mirror stops in the middle of a file, apt can wait without end: a page
# sweep of main once stood here until the job's own limit, and no test had run. So the packages and the browsers
# have four minutes each; an attempt that is not through by then is ended and started again, three in all. What an
# ended attempt had already fetched is kept.
set -uo pipefail
[ $# -gt 0 ] || { echo "usage: install-ci-browsers.sh <browser>..." >&2; exit 2; }
limit=${BROWSER_INSTALL_LIMIT_SECONDS:-240}
# The timeout of Ubuntu 26.04 ends only the process it started; GNU's ends that process's children too.
timeout=$(command -v gnutimeout || command -v timeout)

attempt() {
  # Root from the start: the runner's own user could not end apt. KILL, because a helper may ignore TERM and keep
  # the package lock.
  sudo env "PATH=$PATH" "$timeout" --signal=KILL "$limit" node_modules/.bin/playwright install-deps "$@" &&
    "$timeout" --signal=KILL "$limit" node_modules/.bin/playwright install "$@"
}

for n in 1 2 3; do
  attempt "$@" && exit 0
  echo "::warning::The browser install did not finish (attempt $n of 3)."
  [ "$n" = 3 ] && break
  # dpkg has a session of its own, which the limit does not reach: it gets a minute to end, then it is ended too.
  # What it left half done is finished, in a minute at most.
  for _ in $(seq $((limit / 4))); do pgrep -x dpkg >/dev/null || break; sleep 1; done
  sudo env "PATH=$PATH" pkill -KILL -x dpkg
  sudo env "PATH=$PATH" "$timeout" --signal=KILL $((limit / 4)) dpkg --configure -a
done
exit 1
