# Quality gates: the house standard

Status: standard, 2026-12-01. Source: Starlings `scripts/verify.sh`,
`verify-fast.sh`, `verify-changed.sh`, `.githooks/`, `check-docs.mjs`,
`docs-freshness.mjs`, `check-security-proof.mjs`, `check-copy.mjs`; Septena
`scripts/lint-shell-copy.py`, site `scripts/check-copy.mjs`, `ci.yml` and
`site.yml` (the `mz-mini` runner); Bipe `scripts/verify` in bipe-api,
bipe-web and bipe-shared; Headroom `ci.yml` and `.githooks/pre-push`.

A gate is the set of checks that must pass before code lands on `main`.
Every repo has one gate, with one entry point. An agent, a hook, CI and a
land queue all call that entry point. Nobody copies its steps into a
workflow.

Write rules for agents in ASD-STE100 technical English.

Other standards that this one uses:

- [changelog](changelog.md) §4: the changelog gates.
- [alerts](alerts.md) §4 and §6: which CI failures mail mz, path filters.
- [factory](factory.md) §8: builds and failures during a factory run.

---

## 1. One entry point, three modes

Every repo has `scripts/verify`. A pnpm repo also exposes it as
`pnpm verify` and `pnpm verify:changed`. Best today: Starlings.

| Mode | Command | Who runs it | What it checks |
|---|---|---|---|
| Staged | `scripts/verify --staged` | The pre-commit hook | Cheap checks on the staged files only. No build. Seconds. |
| Changed (fast) | `scripts/verify --changed` (`pnpm verify:changed`) | The agent, before it ships. The pre-push hook. | Every cheap check, then the heavy checks that the changed paths reach. |
| Full | `scripts/verify` (`pnpm verify`) | CI on `main`, the land queue, a release | Everything in §2. |

Rules for the changed mode (Starlings `verify-changed.sh`):

- "Changed" is every file that differs from the merge base with
  `origin/main`: committed, uncommitted and untracked.
- Pass 1 runs every cheap check to the end and lists every failure with the
  command that fixes it. Pass 2 does not start while pass 1 fails. A stale
  doc date must never cost a build.
- Pass 2 runs only the heavy checks that the changed paths reach. A change
  to a lockfile, a shared contract or a fixture reaches every area.
- A change to Markdown only skips pass 2 (Bipe `scripts/verify`).
- `--list` prints the changed files and the plan, and runs nothing.

Rules for every mode:

- Each failure prints one line that names the check and the fix command.
- A repo can add a mode for its own needs (Starlings `verify:fast`, the
  checks with no Xcode; `verify:release`). It does not rename the three.
- The gate fails closed. A missing tool (gitleaks, a toolchain) is a
  failure, not a skip. Exception: a check that needs a secret that only CI
  has (a test database) warns locally and runs in CI.

## 2. What the full gate includes

| Check | Rule | Best today |
|---|---|---|
| Types and build | Every target that ships compiles: typecheck, web build, Apple and Android builds. Generated projects (XcodeGen) generate first. | St |
| Tests | Unit and contract tests. No UI tests and no simulator in the gate unless the target says so. | St |
| Lint | The stack's linter and the repo's own lint rules (design, registry literals, glossary). | Se |
| Copy lint | §3. | Se |
| Secrets scan | §4. | St |
| Security proof | Every public security claim names a test that still exists. Only in a repo that makes public security claims. | St (`check-security-proof`) |
| Docs freshness | §5. | St |
| Changelog | `--check` and, on a PR or in the land queue, `--require <base>` ([changelog](changelog.md) §4). | all |
| Haptics | `haptics.mjs --check` in a repo with a mobile app ([haptics](haptics.md) §9). | Bi |
| Generated files | Every generated file matches its source (`--check` on each generator). | St, Bi |

## 3. Copy lint

The humanizer skill is a step for the agent that writes the copy. The copy
lint is the mechanical half, and it runs in the gate. Best today: Septena
(app `lint-shell-copy.py`, site `check-copy.mjs`).

- No em dash in rendered copy.
- No retired term. The list lives in the registry, one file
  (Septena `retired-terms.json`, Headroom glossary).
- No hand-typed value that a registry owns: a price, a limit, a count.
- No new user-facing literal that skips the registry or the string tables.
- Check the rendered text where the source cannot show the problem (Markdown
  twins, `llms.txt`), and the sources where the rendered text cannot.
- An exception is a line comment `<app>-lint:allow <rule>` with the reason
  above it. A baseline of old hits is allowed only when each entry has a
  reason and an issue. An entry that no longer matches fails, so the
  baseline only shrinks.

## 4. Secrets and security

Best today: Starlings (gitleaks with `.gitleaks.toml`, `SECURITY.md`,
`check-security-proof`).

- Every repo has `SECURITY.md`: where to report, what is in scope, what is
  not.
- Every repo has `.gitleaks.toml`, with the allowlist for test fixtures.
- The staged mode runs `gitleaks git --pre-commit --staged --redact`.
- The full mode runs `gitleaks git --redact --log-opts=<base>..HEAD` on the
  commits of the change, and `gitleaks dir . --redact` before a public
  publish.
- GitHub secret scanning and push protection are on in every public repo.
- A found secret is a rotation, not only a removed line. File one issue for
  mz with the step (factory §2: never do mz's account work).

## 5. Docs freshness

A doc that describes code says which code it describes and when someone
last checked it. Shared tool: `tools/docs-freshness.mjs` (Node built-ins
only; `--strict` for full/CI, `--staged` for pre-commit). Best today:
WERK (`scripts/check-docs.mjs`) and Starlings (`docs-freshness.mjs`).

- Each doc under `docs/` that describes code has front matter with
  `verified: YYYY-MM-DD` and `owns: [paths]`. An `owns` entry can be
  `path#Symbol` for one function or type.
- A doc is stale when a path in `owns` has a commit after `verified`. A
  commit counts on its author date (a rebase changes the commit date). An
  uncommitted change counts as today.
- The full mode fails on a stale doc (`--strict`). The staged mode fails a
  commit that changes owned code and does not move that doc's `verified`.
- The fix is to read the doc against the code, then change the doc or move
  the date. Never move the date without the read.
- An `owns` path that does not exist is an error.
- When a repo adopts this, seed each `verified` with the doc's last commit
  date. The first run lists the docs whose code moved on.

## 6. Hooks

- Hooks live in `.githooks/` in the repo. Turn them on once per clone:
  `git config core.hooksPath .githooks`. A worktree shares the setting.
- `pre-commit` calls `scripts/verify --staged`. `pre-push` calls
  `scripts/verify --changed`. A hook holds no check of its own.
- A repo where `main` takes pushes only from a land queue refuses a push to
  `main` in `pre-push` (Starlings).
- `--no-verify` is allowed only where the target playbook says so (Bipe:
  a hook that would compile on the laptop). CI still runs the gate.

## 7. Where heavy checks run

- Heavy builds never run on mz's laptop. They run on the mini (`mz-mini`)
  through `remote-build`, or in CI. A Starlings-style repo sets
  `git config build.remote true` so `xcodebuild` goes to the mini by itself.
- The verify script takes the machine lock (`build-lock`) and a gate lock,
  so one gate runs at a time per machine (Starlings `gate-lock.sh`). It runs
  at low priority.
- Never two gates at once in one worktree. Never a second build of the same
  scheme while one runs.
- The tools and locks are global (`~/.local/bin/remote-build`,
  `build-lock`). MAP §2 "Machine locks and remote builds" holds the row
  for a future standard.

## 8. CI shape

- **CI calls the verify script.** A job runs a mode, or a named part of it
  (`verify --only web`). A job never repeats the script's steps by hand.
- **Linux for pull requests** where the check does not need a Mac:
  typecheck, tests, web build, copy lint, secrets, docs, changelog. macOS
  minutes cost ten times more and are scarce.
- **Path filters** on every workflow, so a docs-only change starts no build
  ([alerts](alerts.md) §6).
- **Cancel in progress on pull requests and branches only.** `main` is never
  cancelled: a run on `main` finishes, and only the newest waiting commit
  runs after it. Best today: Septena `ci.yml`:

  ```yaml
  concurrency:
    group: ci-${{ github.ref }}
    cancel-in-progress: ${{ github.ref != 'refs/heads/main' }}
  ```

- **Mac jobs run on the mini for same-repo work.** Pushes and pull requests
  from a branch in the same repo use the self-hosted runner with the label
  `mz-mini`. A pull request from a fork uses a GitHub-hosted Mac:

  ```yaml
  runs-on: ${{ (github.event_name != 'pull_request' || github.event.pull_request.head.repo.full_name == github.repository) && 'mz-mini' || 'macos-26' }}
  ```

- **The `runs-on` line is not a guard.** A pull request from a fork runs
  the workflow files of the fork, and the fork can name `mz-mini`. The job
  then runs on the mini as mz, next to every login and token on it. These
  rules are the guard:
  - A public repo with a self-hosted runner requires approval of every
    run from an outside contributor: `approval_policy`
    `all_external_contributors`
    (`gh api -X PUT repos/<repo>/actions/permissions/fork-pr-contributor-approval -f approval_policy=all_external_contributors`).
    Septena and Cargo have it since 2026-12-11.
  - An agent never approves a workflow run from a fork. mz approves it
    after reading the whole diff, `.github/` and build scripts included.
  - A cloud factory machine ([docs/machines.md](../docs/machines.md)) has
    no runner.
- **No sudo** in a job that can land on the mini. Guard hosted-only steps
  with `if: runner.environment == 'github-hosted'`. Install tools with
  `command -v <tool> || brew install <tool>`.
- **`main` never depends on hosted Mac capacity.** GitHub mails "Run
  failed" for a run that it cancelled or could not start. On 2026-12-01
  hosted Macs ran short and every Septena `main` run failed with "not
  acquired".
- **Required checks** on `main` are the full gate's jobs. A repo that lands
  without PRs (land queue, direct push) runs the full gate in the land
  queue or on the push.

## 9. When the gate is red

1. Read the failure. Find the check and the file.
2. **Compare with `main` before you blame the change.** Run the same check
   in a clean worktree of `origin/main`, or read the latest `main` run of
   that job. If `main` fails the same way, the change did not cause it.
3. A failure that `main` also has: do not fix unrelated code in this change.
   Find or file the issue for it, name it in the PR or report, and ship
   what is green (factory §8).
4. A test that times out under load and passes alone is a flake. Run the
   gate again once. A second failure is real. File the flake as an issue.
5. Never commit around a red gate. Never skip a check to land.

## 10. Defaults

These choices are reversible. mz can overrule each one.

- The entry point is `scripts/verify` with `--staged` and `--changed`,
  because Bipe already uses `scripts/verify` and a shell script runs in
  every stack. A pnpm repo keeps `pnpm verify` and `pnpm verify:changed` as
  the names, because Starlings and its docs use them.
- The pre-push hook runs the changed mode, because a push is the last local
  point before CI, and `remote-build` keeps the heavy part off the laptop.
- gitleaks is the secrets scanner, because Starlings already ships a
  config for it and it runs with no network.
- Docs freshness applies to `docs/` only, not to `AGENTS.md` or `README.md`,
  because those have no single code owner.
- The hosted fallback for fork PRs is `macos-26`, the label Septena uses
  today.

## 11. Checklist for a new app

- `scripts/verify` with the three modes, and the pnpm aliases in a pnpm
  repo.
- `.githooks/pre-commit` and `.githooks/pre-push` that call it;
  `core.hooksPath` set in the setup docs.
- The full gate covers every row in §2 that applies.
- A copy lint with the rules in §3, and a retired-terms list.
- `SECURITY.md`, `.gitleaks.toml`, secret scanning on.
- Docs with `verified` and `owns`, checked in the gate.
- CI: Linux for PRs, path filters, PR-only cancel, Mac jobs on `mz-mini`
  with the fork fallback, no sudo on the mini, and fork approval for all
  outside contributors in a public repo.
- The target playbook's Gate section names the local gate command and what
  CI covers.
