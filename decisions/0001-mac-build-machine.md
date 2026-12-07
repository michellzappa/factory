# 0001. One build machine: admission, caps, less building, caches

Status: proposed, 2026-12-06. mz reviews. The rules are in
[standards/mac-builds.md](../standards/mac-builds.md).
Closes the design part of factory#22.

Decision records for the factory live in `decisions/`, numbered from 0001,
one file per decision (from Bipe's numbered ADRs). A record says what we saw,
what we decided, what we did not choose, and how we measure it.

## Context

mz-mini (`Mini.local`: 8 performance cores, 4 efficiency cores, 24 GB
memory) is the only Mac that builds. It runs three GitHub Actions runners
(`cargo`, `septena`, `septena-2`, label `mz-mini`), the Starlings land queue,
every `remote-build` from the laptop, the factory runs, interactive agent
sessions, simulators, and Cargo's own resident service.

The machine lock (`~/.local/bin/build-lock`, one slot, since the 2026-10-19
load-153 incident on the laptop) is taken by `remote-build` and by Starlings
`verify.sh`. CI jobs do not take it. Agents that build in a worktree on the
mini do not take it.

### The incident of 2026-12-06

Measured on the mini at 19:17 CET, and from `gh run list`, the job API and
the runner logs:

| What | Value |
|---|---|
| Load average (1, 5, 15 min) | 934, 743, 513 |
| Swap used | 19.3 of 20 GB |
| Data volume | 90% full, 43 GB free |
| Machine lock | Starlings `verify.sh --release` in `meet-land`, held 4 h 05 min, now on the iOS simulator tests |
| Booted simulators | 2 iPhones: 388 processes, 3.8 GB resident |
| Spotlight and file events | 267 `LegacyImporterHost` processes, 2 to 12 days old; `fseventsd` at 100% CPU |
| Other load | Cargo CI compiling, Septena CI `xcodebuild test`, a whole-disk `du` |

Cargo `Build` (one runner, every Cargo PR and `main` push):

- Last 100 runs (24 h): 35 success, 50 cancelled, 4 failure, 11 still
  queued or running.
- One job alone takes 4.5 to 12 min. Under the load, one job took 150 min.
  PR runs waited up to 478 min for the runner.
- 10:17 to 14:03 UTC the runner took no job. The listener started a worker
  process for job `df22b722`. The worker never wrote its log. The listener
  renewed the job lease for 3 h 46 min until the runner restarted at 14:03.
  `build.yml` has no `timeout-minutes`, so GitHub's default is 360 min.
- Each run compiles five times: Mac Debug, Mac tests, CargoRemoteKit tests,
  Mac Release, iOS, tvOS. The DerivedData is `build/DerivedData` inside the
  checkout. `actions/checkout` cleans the checkout, so every run is a clean
  build.
- Every merge to `main` starts one more full build of code that its PR
  already built.
- 33 agent worktrees in `cargo/.claude/worktrees` hold a `build/DerivedData`
  each (13 GB in total). Agents ran the full gate locally, beside CI.

Septena `ci.yml` and `core.yml` (two runners):

- A job alone takes 2 to 11 min (default DerivedData outside the checkout, so
  builds are incremental). From 13:31 to 14:07 UTC the same jobs took 77 to
  146 min. Waits reached 210 min.

The 2026-10-19 incident (load 153, four Bipe xcodebuilds, two Bipe verifies,
four Starlings gates) had the same cause: many heavy jobs start at once and
nothing admits them one by one. The lock fixed that for the jobs that take
it. CI and agent builds were added later and do not take it.

### Root causes

1. No admission control for CI and agent builds. Up to three CI jobs, the
   land queue, `remote-build` and any number of agent builds run at once.
2. Each heavy job takes every core (`xcodebuild` without `-jobs`, `cargo`
   without `-j`) and, for simulator tests, clones of a simulator.
3. Memory, not CPU, is the limit. Two simulators, two `xcodebuild` and a
   swap of 19 GB give a machine that does almost nothing per second.
4. The same commit builds many times: locally by the agent, on the PR, again
   after each new push, again on `main` after merge, and five schemes each
   time.
5. Cargo CI rebuilds from clean each run.
6. A hung runner worker holds the only Cargo runner for hours. No timeout
   and no watchdog stop it.
7. Nobody sees the queue. The lock prints one holder. GitHub shows per-repo
   queues. Agents push more PRs into a full queue.

## Decisions

Each decision has a recommendation, the alternatives, and the number that
tells us if it works.

### 1. Admission control: one scheduler for every heavy job on the mini

**Decision.** `build-lock` becomes a slot scheduler. It stays one file, one
command name and one lock folder, so every current caller keeps working.

- **Slots.** Two heavy slots. A second job is admitted only while the free
  memory level (`sysctl kern.memorystatus_level`) is 25 or more. One slot
  alone is always free to take. With 8 performance cores and caps of 4
  compile jobs (decision 2), two jobs fill the performance cores and leave
  the efficiency cores to mz, the resident and the agents.
- **Classes and priority.** Each request names a class:
  `mz` (mz at the keyboard, `build-app.sh`) > `main` (CI on `main`, a train,
  the Starlings land queue, a release) > `pr` (CI on a pull request) >
  `agent` (an agent's own build, `remote-build` from an agent). Waiters are
  served by class, then by arrival.
- **Reserve.** The `agent` class holds at most one slot. So CI always gets a
  slot within one job length.
- **Starvation.** A waiter goes up one class for each 20 min it waits, up to
  `main`. Nothing waits behind newer work forever.
- **Max wait.** A CI job waits inside its `timeout-minutes`. An agent waits
  60 min (as today), then stops and relies on CI.
- **Max hold.** Each class has a hold budget: `pr` and `agent` 30 min,
  `main` 45 min, `land` and `release` 90 min. A holder over the budget shows
  as `over` in the status and writes one alert line to the log. Over twice
  the budget, the scheduler does not kill it. The job's own timeout does
  (decision 1, CI timeouts). A waiter never kills a holder.
- **Stale holders.** As today: a dead PID, a reused PID or a lock with no
  PID is cleared. New: a pass-through check by ancestry. A process whose
  ancestor holds a slot passes through, so a verify script inside a CI job
  that holds the slot does not wait for itself.
- **Visibility.** `build-lock --status` prints each slot (class, repo,
  command, age, budget state), the waiters in order, the memory level and
  the booted simulators. `build-lock --status --json` gives the same for
  tools. Every admit and release appends one JSON line to
  `~/Library/Logs/build-lock.jsonl` (class, repo, what, wait seconds, hold
  seconds). That log is how we measure.

**How a CI job takes a slot: the runner job hooks.** Each runner's `.env`
sets `ACTIONS_RUNNER_HOOK_JOB_STARTED` and `ACTIONS_RUNNER_HOOK_JOB_COMPLETED`
to two factory scripts. The started hook waits for a slot with the class
from `GITHUB_EVENT_NAME` and `GITHUB_REF` and records the runner worker's
PID as the holder. The completed hook releases. If the completed hook does
not run, the worker's exit clears the slot as a dead holder. A job named in
`~/.config/build-lock/light-jobs` (a Node site build) takes no slot.

Alternatives:

- *A wrapper in each repo's verify script.* Rejected as the main path: each
  repo must change, and a job that does not call verify (Septena
  `core-apple`, a `cargo build` step) escapes. Verify scripts still take the
  lock outside CI.
- *One runner process per machine.* Not possible across owners: a runner
  registers to one user repo or one organization. `michellzappa/cargo` and
  the `septena` organization need separate runners. Keep the three runners
  behind the scheduler. A runner that waits for a slot costs nothing.
- *A real queue service* (a small daemon). Rejected for now: the mkdir lock
  is proven, has no dependencies and survives restarts. Revisit if the
  scheduler file grows past what a shell script holds.
- *One slot.* Safe, and the default if mz prefers. Two slots with a memory
  gate double the throughput of short CI jobs when memory is free.
  See "Decisions for mz".

**CI timeouts and the runner watchdog.** Every job that can run on the mini
sets `timeout-minutes`: three times its normal length plus the slot wait
(Cargo `Build`: 60). A launchd watchdog on the mini restarts a runner whose
listener has a job and whose worker has written no log line for 15 min, and
logs the restart. It is not known if GitHub's server timeout stops a worker
that never started. The watchdog covers that case.

Measure: slot wait and hold per class (p50, p90) from the log; runner-idle
time while jobs queue; the count of runner restarts.

### 2. Per-build resource caps

**Decision.** Each heavy job uses at most half the performance cores and at
most one booted simulator.

- `xcodebuild -jobs 4`. Keep `-parallelizeTargets`; `-jobs` bounds it.
- Simulator tests: `-parallel-testing-enabled NO` (parallel testing clones
  the simulator; each clone is a full set of simulator processes), or
  `-parallel-testing-worker-count 2` where a suite needs it.
- `swift build` and `swift test`: `-j 4`. Rust: `CARGO_BUILD_JOBS=4`.
  Gradle: `--max-workers=4`, heap at most 3 GB.
- Priority by class: `taskpolicy -c utility` for `main` and `pr`,
  `-c background` for `agent`. `mz` runs at normal priority. `background`
  also slows disk access; that is the purpose.
- The scheduler exports the caps (`BUILD_JOBS=4`, `BUILD_QOS`) to the
  holder, so a verify script reads one place.
- A job that boots a simulator shuts down what it booted when it exits.
  A sweep shuts down a simulator booted for more than 2 h that no slot
  holds.
- Disk scans (`du` of a home folder) are not maintenance. The disk-cleanup
  skill measures named folders only, under `taskpolicy -c background`.

Alternatives: the global Xcode default
`IDEBuildOperationMaxNumberOfConcurrentCompileTasks` caps every Xcode build
without a flag. It also caps mz's Xcode on the mini. Use it only if a repo
cannot pass `-jobs`. Measure first (implementation issue).

Measure: peak load, swap used and memory level during a two-slot day; the
length of one Cargo `Build` with and without the caps.

### 3. Less building

**Decision.** Build each commit once at full size, and only what the change
reaches.

- **PR gate is light.** A PR runs the cheap checks on Linux and, on the
  mini, a Debug build and the unit tests of each platform that its files
  reach (a path map in the repo; shared code means the Mac build and tests).
  No Release build, no second platform on a PR.
- **The full gate runs once, before `main`.** Release builds, every
  platform, simulator tests: on the merge train (below) or, without a
  train, on the push to `main`. A `main` push whose commit a train already
  tested starts no build.
- **Merge train.** A factory tool, `tools/train.mjs <repo>`. GitHub's merge
  queue is not available for repos owned by a user account, so the factory
  builds its own. It takes the PRs that are ready (light gate green,
  reviewer passed, risk `low` or `medium`, label `train`), merges them on
  top of `main` into `train/<n>` with merge commits, and the full gate runs
  on that push. Green: the tool pushes `train/<n>` to `main` as a fast
  forward, and GitHub marks every PR in it merged. Red: it splits the train
  in halves and runs again, down to the one PR that fails; that PR goes back
  to its author with the log. The train needs merge commits (a squash
  changes the tested commit). Cargo and Septena already allow them. The
  Starlings land queue is a train already; it keeps its own tool and takes
  the `main` class.
- **Cancel runs of closed PRs.** A Linux job on `pull_request: closed`
  cancels the queued and running runs of that branch. A shared workflow in
  the factory repo, called from each app repo.
- **Drafts do not build on the Mac.** Mac jobs skip a draft PR and run on
  `ready_for_review`. An agent opens a draft while it still works.
- **Agents never run the full gate locally when CI runs it.** Local builds
  on the mini are for a compile-error loop: one scheme, Debug, `agent`
  class, through the scheduler. `scripts/verify --changed` on the mini runs
  the cheap checks and the unit tests of the touched package only.
- **Docs-only changes** start no Mac job (path filters, as gates.md §8).

Alternatives: *no PR build, train only.* Fastest machine, but an agent gets
no compile feedback before the train, and a red train costs a bisect. Keep
the light PR build while it is short (under 5 min warm). *GitHub merge
queue:* not available for user-owned repos.

Measure: Mac builds per merged PR (today for Cargo: a local build, one PR
build per push, one `main` build, five schemes each; not yet counted);
Mac minutes per merged PR; time from "ready" to merged.

### 4. Caching

**Decision.** CI keeps its build products outside the checkout, per runner.

- DerivedData: `-derivedDataPath ~/Library/Caches/ci/<runner>/<repo>/<xcode-build>/DerivedData`.
  Outside `_work`, so the checkout clean does not wipe it. One folder per
  runner, so two jobs never write the same folder. The Xcode build number in
  the path starts a clean cache when Xcode changes.
- Swift packages: `-clonedSourcePackagesDirPath` under the same root.
  `swift test --scratch-path` under the same root.
- Rust: `CARGO_TARGET_DIR` under the same root on the mini. The hosted
  `rust-cache` action stays for hosted runners only (on the mini it uploads
  to GitHub's cache and back, which is slower than the disk).
- A clean build runs on the train or `main` once a week, and always for a
  release, so a cache never hides a clean-build failure.
- Budget: all CI caches on the mini 25 GB in total (the data volume has
  43 GB free). The disk-cleanup skill prunes cache folders not used for 7
  days, then the oldest, until under budget, and removes `build/DerivedData`
  in agent worktrees older than 3 days.
- Xcode compilation caching (`COMPILATION_CACHE_ENABLE_CACHING`) can share
  compile results across worktrees and runners. Not decided: measure it on
  Cargo first.

Measure: Cargo `Build` length warm against clean; cache size per repo; disk
free on the data volume.

### 5. Capacity

**Decision.** Fix admission, caps, building and caches first. Buy or rent
only on numbers.

- Cargo and Septena are public repos. GitHub-hosted standard runners are
  free for public repos, macOS included, within a concurrency limit. Hosted
  Macs ran short on 2026-12-01, so `main` stays on the mini (gates.md §8).
  Proposal: an overflow router. A Linux job reads the scheduler status from
  the mini (through an endpoint or a status file that the mini publishes)
  and sends a public repo's PR build to `macos-26` when more than two jobs
  wait. The train and `main` stay on the mini.
- Private repos (Starlings, Bipe) pay per hosted minute; macOS costs about
  ten times Linux. Hosted overflow there is mz's call.
- A second Mac is the answer when, after decisions 1 to 4 run for two
  weeks, the `main`-class slot wait p90 stays above 15 min, or the PR wait
  p90 stays above 60 min. A second Mac joins with its own runners and its
  own scheduler, with labels that say which repos it takes.

### 6. Agent orchestration

**Decision.** The number of PRs that wait for a Mac build is limited, not
the number of agents.

- Per repo, at most two non-draft PRs wait for a Mac build at once. Other
  agents keep working; their PRs stay drafts until a place frees.
- Before it marks a PR ready, an agent reads the queue
  (`build-lock --status --json` on the mini, or `gh run list --status queued`
  elsewhere). With more than four Mac jobs waiting, it leaves the PR as a
  draft, labels it `train`, and the train takes it.
- A factory run on a Mac target works one issue at a time (factory.md §12.11
  already) and never builds the full gate locally.
- Interactive sessions follow the same rules. 33 agent worktrees building
  Cargo locally (2026-12-06) is the case this rule stops.

RUN.md gets the two rules that need no new tool now (no local full Mac gate
when CI runs it; at most two Mac-waiting PRs per repo). The train and queue
rules go in when their tools exist.

## Consequences

- One scheduler file grows: classes, slots, a log. It stays one shell file
  with no dependencies.
- The runners get two hook scripts and a `.env` line each. The watchdog is
  one LaunchAgent.
- Cargo CI changes the most: timeout, cache path, light PR gate, drafts,
  cancel-on-close. Septena changes caps, timeouts and the Rust target
  folder. Starlings gives its land queue the `main` class and shuts down
  its simulators.
- A PR no longer proves the Release build. The train proves it before
  `main`. A repo without a train proves it on `main` and fixes forward.
- The train pushes to `main`. A repo that adds branch rules must let the
  train's token push.

## Decisions for mz

1. Two slots with the memory gate, or one slot.
2. The merge train: the train tool pushes tested commits to `main` with
   merge commits; PRs get the light gate only.
3. Hosted Mac overflow for PR builds of the public repos (free) and, if
   wanted, the private repos (paid).
4. The threshold for a second Mac (proposed: `main` wait p90 over 15 min
   for two weeks after the fixes).
5. Spotlight on the mini: exclude `~/actions-runners`, `~/remote-builds`,
   `~/Library/Caches/ci`, DerivedData and agent worktrees from indexing.
   This needs mz in System Settings (Spotlight privacy), once.

## Baseline to measure against (2026-12-06)

- Cargo `Build`: 4.5 to 12 min alone; up to 150 min under load; up to
  478 min wait; 1 run in 3 succeeded, 1 in 2 cancelled.
- Septena `ci.yml`: 2 to 11 min alone; 77 to 146 min under load; up to
  210 min wait.
- Peak load 934, swap 19.3 of 20 GB, 2 booted simulators, 3 CI jobs and one
  4-hour land gate at once.
