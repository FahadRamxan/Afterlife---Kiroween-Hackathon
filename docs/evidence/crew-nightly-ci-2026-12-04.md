# Kiro Crew: the nightly CI job's third run (4 December 2026)

- **Job:** `afterlife-nightly-ci` (id 05bc8d13), scheduled for 2 AM Pakistan time and started by hand at 16:20 PKT on 4 December. Its text and the command that added it are in [`docs/kiro-formats.md`](../kiro-formats.md).
- **Who ran it:** Kiro Crew woke a Kiro agent in a checkout of this repo on `main` (0d04020, after PR #101). The agent pulled, installed, started `pnpm ci:local` in the background with its output going to a log, checked the log every 5 minutes, and reported one line.
- **Result:** `ci:local PASSED`, all 11 steps, in about 36 minutes. It used 1.6 Kiro credits.

## The agent's messages, as it sent them (times in PKT)

```text
16:21 Started. Checking every 5 minutes until it ends.
16:26 Still running at 5 min — hook tests passing. Checking again at 10 min.
16:31 Integration tests running fine at 10 min. Checking again at 15 min.
16:36 E2E tests running well at 15 min. Checking at 20 min.
16:41 At 20 min — export passed, now running `proof:shifa` (200 proof cases). Checking at 25 min.
16:46 Proof cases at 178/200 and all "same". Checking at 30 min for the final result.
16:51 Proof passed (y2k differences are expected — expired batches). Docker builds running. Checking at 35 min.
16:56 **ci:local PASSED** — all 11 steps green (lint, typecheck, audit, test 2000 runs, e2e, export, proof, docker build ×2, docker smoke, toolchain) in ~34 minutes total.
```

## The end of `ci:local`'s own log

```text
=== ci:local summary
PASS  lint  7.8s
PASS  typecheck  7.5s
PASS  audit  1.6s
PASS  test (FC_NUM_RUNS=2000)  10m 33s
PASS  e2e  8m 48s
PASS  export  31.0s
PASS  proof  8m 47s
PASS  docker build api  34.5s
PASS  docker build worker  1m 12s
PASS  docker smoke  45.9s
PASS  graveyard toolchain  1m 18s
ci:local PASSED
```

Counts from the same log:

```text
Test Files  266 passed (266)
Tests  2316 passed (2316)
@afterlife/e2e:e2e:   181 passed (8.7m)
strict: seed 1998, 200 cases on 4 lanes, 195 same, 0 different, 5 skipped, in 381 s
y2k: seed 1998, 60 cases on 4 lanes, 50 same, 10 different, 0 skipped, in 112 s
y2k: all 10 differences are bills with a batch good until 2000+
```

The ten Y2K differences are the expected ones: every one is a bill with a batch good until 2000 or later, which the 1998 app refuses because of its two-digit-year bug. The proof step checks that, and it passed.
