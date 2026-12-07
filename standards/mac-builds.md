# Mac builds: the house standard

Status: proposed, 2026-12-06. Why: [decisions/0001](../decisions/0001-mac-build-machine.md).
Source: the mz-mini incidents of 2026-10-19 (load 153) and 2026-12-06
(load 934, swap full, Cargo CI blocked for hours), Starlings `build-lock`,
`gate-lock.sh` and `verify.sh`, Septena `ci.yml`, Cargo `build.yml`.

One Mac builds for every app: mz-mini. Its cores, memory and simulators are
shared by CI, the land queue, `remote-build`, factory runs and interactive
agents. These rules keep it usable for all of them.

Write rules for agents in ASD-STE100 technical English.

---

## 1. Every heavy job takes a slot

A heavy job is an `xcodebuild`, `swift build` or `swift test`, a `cargo`
build of a native library, a Gradle build, or a simulator test.

- Every heavy job on the mini runs inside a `build-lock` slot. No
  exceptions: CI, the land queue, `remote-build`, verify scripts, agents.
- CI jobs take the slot through the runner job hooks. A repo does not add
  the lock to its workflow.
- A script takes the slot with `build-lock --class <class> "<what>" <command>`.
- The mini has two slots. A second job starts only when the memory level is
  25 or more (`sysctl kern.memorystatus_level`).
- Classes, highest first: `mz`, `main` (CI on `main`, a train, a land
  queue, a release), `pr`, `agent`. A request without a class is `agent`.
- `agent` jobs hold at most one slot.
- A waiter rises one class for each 20 min it waits, up to `main`.
- A waiter never kills a holder. A holder over its budget shows as `over`
  in the status. Budgets: `pr` and `agent` 30 min, `main` 45 min, a land
  queue or a release 90 min.
- See the machine: `build-lock --status` (people), `build-lock --status --json`
  (tools). The log is `~/Library/Logs/build-lock.jsonl`.

## 2. Every heavy job is capped

- `xcodebuild -jobs 4`. `swift build -j 4`, `swift test -j 4`.
  `CARGO_BUILD_JOBS=4`. Gradle `--max-workers=4`, heap 3 GB or less.
  The slot exports `BUILD_JOBS`; read it instead of a number.
- `main` and `pr` jobs run under `taskpolicy -c utility`, `agent` jobs
  under `taskpolicy -c background`.
- Simulator tests run with `-parallel-testing-enabled NO`, or a worker
  count of 2 at most. One booted simulator per slot.
- A job shuts down every simulator it booted, in an exit trap.
- Never scan a whole disk or home folder with `du` or `find` on the mini.
  Measure named folders.

## 3. CI on the mini

- Every job that can run on the mini sets `timeout-minutes`: three times
  its normal length, plus 15 min for the slot. Never the default (360).
- Mac jobs skip draft PRs and run on `ready_for_review`:

  ```yaml
  on:
    pull_request:
      types: [opened, synchronize, reopened, ready_for_review]
  jobs:
    build:
      if: github.event_name != 'pull_request' || !github.event.pull_request.draft
  ```

- Each repo calls the factory's cancel-on-close workflow, so a closed or
  merged PR leaves no queued run.
- Concurrency as gates.md §8: cancel in progress on PRs, never on `main`.
- Path filters as gates.md §8: a docs-only change starts no Mac job.
- The mini keeps three runners (`cargo`, `septena`, `septena-2`): a runner
  serves one owner. The slots, not the runners, limit the load.

## 4. Build once, at the right size

- **PR gate:** the cheap checks on Linux, then on the mini a Debug build and
  the unit tests of each platform that the change reaches. The repo keeps
  the path-to-platform map in its verify script. Shared code reaches the
  Mac build and tests.
- **Full gate:** Release builds, every platform, simulator tests. It runs on
  the merge train before `main`, or on the push to `main` in a repo without
  a train. A `main` commit that a train tested is not built again.
- **Merge train:** `tools/train.mjs <repo>` merges the ready PRs on top of
  `main` with merge commits, runs the full gate once, and fast-forwards
  `main` when green. On red it splits the train until one PR fails, and
  sends that PR back to its author. The Starlings land queue is its train.
- A weekly clean build runs on the train or `main`. A release always builds
  clean.

## 5. Caches live outside the checkout

- DerivedData: `~/Library/Caches/ci/<runner>/<repo>/<xcode-build>/DerivedData`
  through `-derivedDataPath`. Never inside the checkout: `actions/checkout`
  cleans it.
- Swift packages through `-clonedSourcePackagesDirPath`, `swift test` through
  `--scratch-path`, Rust through `CARGO_TARGET_DIR`, all under the same root.
- One cache folder per runner. Two jobs never write one folder.
- Budget: 25 GB for all CI caches on the mini. The disk-cleanup skill prunes
  folders unused for 7 days, then the oldest, until the total is under
  budget. It removes `build/DerivedData` in agent worktrees older than 3 days.

## 6. Agents

- Never run the full gate locally when CI runs it. On the mini, a local
  build is one scheme, Debug, in the `agent` class, to fix a compile error.
- `verify --changed` on the mini runs the cheap checks and the unit tests of
  the touched package. The build goes to CI.
- At most two non-draft PRs per repo wait for a Mac build. Other PRs stay
  drafts until a place frees.
- With more than four Mac jobs waiting (`build-lock --status --json`, or
  `gh run list --status queued` off the mini), leave the PR as a draft with
  the label `train`. The train takes it.
- Heavy builds never run on mz's laptop (gates.md §7).

## 7. Capacity

- `main` and the train always build on the mini. Hosted Macs ran short on
  2026-12-01.
- PR builds of a public repo may overflow to GitHub-hosted `macos-26` when
  more than two jobs wait (free for public repos). A private repo overflows
  only if mz turns it on (paid per minute).
- A second Mac is due when, for two weeks, the `main` class waits more than
  15 min at p90, or the `pr` class more than 60 min at p90. The numbers come
  from `build-lock.jsonl`.

## 8. Checklist for a repo with a Mac build

- [ ] Every Mac job has `timeout-minutes`.
- [ ] Mac jobs skip drafts and the repo calls cancel-on-close.
- [ ] DerivedData, packages and Rust targets live under `~/Library/Caches/ci/`.
- [ ] `xcodebuild -jobs "$BUILD_JOBS"` (or 4), no parallel simulator clones,
      simulators shut down on exit.
- [ ] The PR gate is Debug plus unit tests per reached platform; the full
      gate runs on the train or `main`.
- [ ] The repo's `AGENTS.md` says: no local full gate on the mini.
- [ ] The target playbook names the train or the land queue.
