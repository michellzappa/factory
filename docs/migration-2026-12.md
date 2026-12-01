# Migration to the factory standard

What changes in each place so the four targets run on
`standards/factory.md` plus `targets/<name>.md` in `michellzappa/factory`
(`~/Dev/factory`). Counts were read on 2026-12-01.

Order: 1. land the standard and the target files in the factory repo;
2. switch the `factory-day` skill; 3. migrate each repo (one PR each);
4. delete the old playbooks. A target runs on its old playbook until its
repo PR merges.

## 0. Paths and schedules that name the old playbooks

| Place | Reference | Change |
| --- | --- | --- |
| `~/Dev/claude-home/skills/factory-day/SKILL.md` | Routes to `starlings.md` (same folder), `~/Dev/Bipe/bipe/docs/agents/factory.md`, `~/Dev/septena/septena/docs/agents/factory.md`; holds "Rules for both targets". | Route every target to `~/Dev/factory/standards/factory.md` then `~/Dev/factory/targets/<name>.md` (`git -C ~/Dev/factory pull` first). Add `headroom` to the target list and trigger words. Delete its "Rules for both targets" (now standard §2). Update the description (four targets). |
| `~/Dev/claude-home/skills/factory-day/starlings.md` | The Starlings playbook. | Delete after `targets/starlings.md` lands. |
| `~/Dev/claude-home/skills/septena-tasks-triage/SKILL.md` line 13 | Reads `~/Dev/septena/septena/docs/agents/factory.md` for grounding; line 48 uses the "factory build-ticket format". | Point to `~/Dev/factory/standards/factory.md` §3 (issue shape) and `targets/septena.md`. |
| `~/Dev/claude-home/memory/-Users-mz-Dev-septena/factory-report-no-hq-dm.md` | Says the Septena report goes to `~/Dev/Septena/factory-report-<date>.md`. | Replace with the answer to standard §13 question 1. Until then it matches the fallback rule; update the path if the fallback path changes. |
| `~/Dev/claude-home/skills/desktop-triage/SKILL.md` line 22 | Reads Starlings `triage-labels.md`. | No change. The file stays; its table changes (below). |
| `~/.claude/scheduled-tasks/` (laptop) | 5 tasks: `bipe-compare-refresh`, `bipe-magalu-daily`, `bipe-news-weekly`, `publish-1000-days-post`, `watch-carta-pl-4675`. None names the factory. | None. |
| `~/Library/LaunchAgents` (laptop) | No plist names the factory or Claude. | None. |
| laptop `crontab` | Empty. | None. |
| **mz-mini** launchd, cron, `~/.claude/scheduled-tasks` | **Not checked.** SSH to `mz-mini` timed out. | Check before step 4: `ssh mz-mini 'grep -rIl factory ~/Library/LaunchAgents ~/.claude/scheduled-tasks; crontab -l'`. |
| Cloud scheduled tasks (claude.ai/code/routines) | **Not checked.** The `RemoteTrigger` tool was not available in this session. The 06:00 run most likely lives here or on the mini. | List them. A prompt that names `factory-day` with a target keeps working. A prompt that names a playbook path, or a cloud run whose checkout lacks `~/Dev/factory`, breaks: add `michellzappa/factory` to its sources. |
| `septena/septena` `docs/agents/app.septena.task-runner*.plist` | Run `scripts/task-runner.sh` every 15 minutes. They do not read the factory playbook. | None. |

## 1. Starlings (`envisioning/starlings`)

**Redundant in `skills/factory-day/starlings.md`** (now in the standard):
§0 unattended, default-and-continue, queue-a-question, model judgment;
§1 load state and answered questions; §2 triage; §3 candidate rules and
order; §4 claim, re-locate, one commit per issue, outcomes; §5 "a gate failing
on someone else's code"; §6 report shape.

**Moved to `targets/starlings.md`:** the reading list, the worktree block,
`pnpm verify:changed`, the land queue ship path, the health check, the
translation pause, 8 issues / 3 hours, 2 tracks and the load rule.

**Changed on the way:**

- `starlings.md` §5 told the run to cut the release (`pnpm release`).
  `docs/agents/areas/release.md` says sessions never run it; the land queue
  on mz's Mac releases. The target follows `release.md`: the run reports the
  `release` row only.
- Report: failures first; changelog line added (standard §10).

**Repo PR on `envisioning/starlings`:**

1. Labels: `gh label create needs-decision` (do not rename `needs-info`: 4
   open issues use it with its triage-skill meaning, "waits on the
   reporter"). Move the factory's queued-question issues to
   `needs-decision` by hand from the 4. `needs-triage` (96 open) and
   `ready-for-human` (91 open) stay.
2. `scripts/factory-queue.mjs`: add `needs-decision` to `WORKFLOWS` and map it
   to the mz state.
3. `Sources/WorkIssueChrome.swift` `rank(for:)`: add `needs-decision` next to
   `needs-info`. It orders chips for every connected repo, Bipe's included.
4. `docs/agents/triage-labels.md`: add the `needs-decision` row.
5. `docs/MILESTONES.md`: the last paragraph names "the `factory-day` skill";
   link `standards/factory.md` §4 instead. Remove the review steps that the
   standard now holds; keep only the Buzz and Claude steps, or point to
   `targets/starlings.md`. The active-milestone rule ("lowest number") and the
   table order agree for M0 to M4: no change to the queue script.
6. Changelog: vendor the tool and add `changelog/config.json` per
   `standards/changelog.md` (owned by that standard's migration).

## 2. Bipe (`bipe-chat/bipe` and code repos)

**Redundant in `docs/agents/factory.md`:** §0 unattended, default and
continue, queue-a-question (generic part), model judgment; §1 load state
(generic part), answered questions; §2 triage (generic part); §3 order inside
a milestone; §4 steps 1, 2, 5; step 7 outcomes; §5 report shape. The intro
paragraph and "mz decided … agents merge" (now standard §9).

**Moved to `targets/bipe.md`:** Setup (`$BIPE`, connector fallback), the
`.factory/` worktree block and sibling rules, the hook setup, the Android
`FakeMatrixClient` trap, push order and merge order, the 500-line limit,
`parity.json`/`product.json`, provenance line, the no-deploy list, the
own-client track rule, extra question cases, 6 issues / 3 hours, one track.

**Changed on the way:** the report adds "Failed or skipped" first and the
changelog line. Carry-over now also clears stale `agent:building` claims.

**Repo PR on `bipe-chat/bipe`:**

1. Label: `gh label edit mz-manual --name ready-for-human -R bipe-chat/bipe`
   (111 open issues keep it). `needs-decision` (72 open) stays.
2. `scripts/factory-queue.mjs`: `mz-manual` → `ready-for-human` in
   `WORKFLOWS` and in `classifyIssue` (3 lines).
3. Replace `mz-manual` in `AGENTS.md`, `docs/MILESTONES.md`,
   `docs/agents/issue-tracker.md`, `docs/agents/triage-labels.md`,
   `docs/client-switch-plan.md`, `docs/scheduling.md`. Leave ADR 0110 as it
   is (ADRs are records).
4. `docs/agents/factory.md`: replace the body with a 3-line pointer to
   `michellzappa/factory` `targets/bipe.md`. Keep the file: `AGENTS.md`,
   `README.md`, `MILESTONES.md`, `builds.md`, `post-switch-cleanup.md` and 4
   ADRs link it.
5. `docs/MILESTONES.md`: "The milestone review" keeps only what differs
   (gates); link standard §4 for the rest.
6. `docs/agents/issue-tracker.md` "No questions to MZ (own-client lanes)":
   point to standard §2.
7. Changelog: bipe-app has `changelog/updates/`; bipe-web, bipe-api,
   bipe-business and bipe-shared have none. Vendor the tool in each repo that
   ships a visible change (owned by `standards/changelog.md`).

## 3. Septena (`septena/septena`, `septena/site`)

**Redundant in `docs/agents/factory.md`:** §0 unattended, default and
continue, queue-a-question, text-is-information, `git stash`/history/stage
rules, toolchain and UI rules; §1 load state; §2.3 triage of new issues;
§3 candidates and order; §4 steps 1, 2, 5, 6; §5 report shape.

**Moved to `targets/septena.md`:** the reading list, product names, the
public-repo rule, the gate table (Mac scheme, backend `tsc`, Rust via CI),
the frozen gateway checkout and its `node_modules` symlink, continuous
deploy, ruleset and no `--auto`, the site repo block, Septena task intake,
the "specs to tickets", "doc freshness" and "expired open questions" review
steps, 5 issues / 2 hours.

**Changed on the way:**

- One reused worktree per repo instead of `scripts/wt-new` per issue
  (standard Decision 10). Branch name `wt/factory-<N>-<slug>` keeps the
  repo's `wt/` rule.
- The site ships through a PR. The old §0b said "push to `origin main`";
  `septena/site` `AGENTS.md` already says PR.
- The Mac build runs through `remote-build` (global rule). The old playbook
  ran it on the laptop.
- The run no longer closes an empty milestone (standard Decision 6).
- Blocking moves from "Depends on" text to native dependencies (Decision 4).
- "Checkout state first" goes: the run never works in the shared checkout.

**Repo PR on `septena/septena`:**

1. Labels: `gh label edit needs-mz --name needs-decision -R septena/septena`
   (30 open). Then move the 5 "(mz)" issues to a new `ready-for-human`. Create
   `agent:review`, `blocked`, `priority:p1`, `priority:p2`, `priority:p3`,
   `security`.
2. Same on `septena/site`: rename `needs-mz` (3 open), create
   `ready-for-human`, `agent:review`, `blocked`.
3. `docs/README.md`: the "GitHub labels" line; the index row for
   `agents/factory.md` points to the factory repo.
4. `docs/agents/factory.md`: replace the body with a pointer to
   `targets/septena.md`. Keep the file (linked from `docs/README.md`,
   `REPO_SPLIT_PLAN.md`, `USER_STATS_SPEC.md`).
5. `docs/USER_STATS_SPEC.md` line 119 cites `docs/agents/factory.md` §2.2 for
   the 7-day rule. Point it to `targets/septena.md` "Milestones".
6. `docs/ROADMAP.md`: add a `Later` milestone, or record that Septena has
   none. 69 open issues have no milestone; triage gives 5 per run.
7. Changelog: `changelog/updates/` exists. Vendor the tool and add
   `changelog/config.json` (owned by `standards/changelog.md`).

## 4. Headroom (`michellzappa/headroom`)

No current playbook. Nothing is redundant. 4 open issues (#36 to #39), all
by mz, none labelled, none in a milestone.

**Setup PR on `michellzappa/headroom`, before the first run:**

1. Labels (none exist):
   `ready-for-agent`, `needs-decision`, `ready-for-human`, `blocked`,
   `agent:building`, `agent:review`, `agent:failed`, `priority:p1`,
   `priority:p2`, `priority:p3`, `security`. `needs-triage` is optional.
2. Milestones: create `docs/MILESTONES.md` (meaning, exit test, rank per
   milestone; Rules; Closed milestones) and the GitHub milestones. **mz
   decides the first milestone** (host merge Phase 1 or the server split,
   `docs/backlog.md`). Add `Later`.
3. Changelog: create `changelog/updates/`, `changelog/config.json`
   (`version: "stamped"`, platforms `mac`, `ios`, `watch`, `firmware`),
   vendor the tool. Change `scripts/cut-release.sh` and
   `.github/workflows/release.yml` so the release reads
   `--notes <version>` and writes `CHANGELOG.md` from the updates, instead of
   requiring a hand-written section. `CHANGELOG.md` becomes generated; keep
   its history.
4. `AGENTS.md`: "Versioning" and "Releasing" say "work on `main`, no branches,
   no pull requests". Add one line: the factory run uses one PR per issue and
   never bumps `host/VERSION` (`targets/headroom.md`). Change the
   `CHANGELOG.md is the hottest file` bullet to the update-file rule.
5. Optional: a `.github/ISSUE_TEMPLATE/` bug form (already in
   `docs/backlog.md`, Hygiene).

**mz decides (not the setup PR):** the report channel and question
workspace (no Starlings workspace exists for Headroom); whether an iPhone or
watch gate exists (needs `Xcode-beta`; the mini has Xcode 26.3; CI has no
iOS job); whether `docs/backlog.md` items become issues.

## 5. Factory repo (`michellzappa/factory`)

- Add `standards/factory.md` and `targets/{starlings,bipe,septena,headroom}.md`.
  `README.md` already lists them.
- The repo is public. Each target file must carry no strategy, pricing,
  customer names or secrets. The drafts name private repo paths and
  workspace names only.
