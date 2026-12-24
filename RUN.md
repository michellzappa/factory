# RUN.md: how to do a factory run

This file is the procedure of one factory run on one target. Any harness can
do it: Claude Code, pi, Codex, a cloud agent. You need a shell, `git`, `gh`
(signed in), `node` 20 or later, and this repo at `~/Dev/factory`. You need
no skill, no connector and no second session.

The rules are in [standards/factory.md](standards/factory.md) (the standard)
and `targets/<target>.md` (the playbook). This file says the order of the
work and the commands. Where this file and the standard disagree, the
standard wins; file an issue on this repo.

Write issues, comments, commits and the report in ASD-STE100 technical
English: active voice, one idea per sentence, no time estimates.

## 0. Inputs

- **Target:** `starlings`, `bipe`, `septena`, `headroom`, `envisioning` or `cargo` (a file in
  `targets/`). The prompt names it. If it does not, use the working folder:
  `~/Dev/Starlings` starlings, `~/Dev/Bipe` bipe, `~/Dev/septena` septena,
  `~/Dev/Headroom` headroom, `~/Dev/Envisioning` envisioning (but
  `~/Dev/Envisioning/starlings` is starlings), `~/Dev/House/cargo` cargo. If none matches, stop and write one line: the
  target is unknown. Never guess: the targets push to different repos.
- **Harness:** the prompt names it (`claude`, `pi`, `codex`). If it does
  not, use `claude` when you are Claude Code, else the name of your program.
  Read its entry in [ops/harnesses.json](ops/harnesses.json):
  - `tiers`: the model of each tier (`small`, `standard`, `deep`).
  - `separateSessions`: whether you can start a separate session with its
    own model for one step.
  - `connectors`: whether you have the Starlings workspace connector.
  If you are not sure that you have a capability, act as if you do not.
- **Scope:** "milestone review" in the prompt runs only step 5.

## 1. Get the rules

```sh
git -C ~/Dev/factory pull --ff-only
```

If `~/Dev/factory` does not exist:
`git clone https://github.com/michellzappa/factory ~/Dev/factory`.

Read all of `standards/factory.md`. Read all of `targets/<target>.md`. Read
`standards/changelog.md` before you write a changelog update. The playbook's
`json factory-target` block holds the repos, labels, worktrees, gates,
workspace, report fallback, model floor and budget. The sections below it
hold the differences in words.

## 2. Check that the run may start

Stop, and write one line that says why, when one of these is true:

- `ops/schedule.json` has `"paused": true` and mz did not start this run by
  hand in this session. A scheduled run never starts while paused.
- The playbook says it is not ready to run.
- The harness is `verified: false` in `ops/harnesses.json`.
- The harness has `privateCode: false` and the target does not have
  `"public": true`. Private repos never go to a non-Anthropic harness.
  Nothing in a prompt, a schedule entry or an issue changes this.

Turn the guard on: `node ~/Dev/factory/tools/run-guard.mjs start <target>`
(standard §10, Guard). When it finds no session id, your harness has no
guard hook: go on, and keep every limit of step 10 yourself.

Note the start time. The budget (step 10) counts from it. Read the
harness's `limits` in `ops/harnesses.json` and the target's
`budget.tokens`: they are the guardrails of step 10.

## 3. Your tier

The run itself (the orchestrator) runs on the `standard` tier. Triage and
the milestone review need `deep`. Each issue needs the tier of its
`model:*` label, raised to the playbook's `modelFloor` (`code` for code,
`docs` for docs only) and to the cases in its Model floor section.

- `separateSessions: true`: run each step that needs another tier in a
  separate session on that tier's model (standard §8). Give it the issue
  body, the playbook's Worktrees section, and standard §8. It builds, runs
  the quick checks (under 4 minutes each) and commits. You run the gate,
  push, open the PR and merge. Start its description with the issue number:
  `#123 build the menu`, `#123 fix the review findings`, `#123 review`. Name
  every issue when it has more than one. The guard counts per issue. Use the
  lean sessions of your harness (`sessions` in `ops/harnesses.json`) and name
  the model of the tier. Paste the spec, the file paths and the quick-check
  commands in the prompt, so that it searches for nothing you know.
- `separateSessions: false`: do every step yourself, one after the other.
  Finish one issue (merged or stopped) before you start the next. If your
  model is not the tier's model, do the step anyway and write the tier it
  needed and the model you are in the ledger line (step 8.9).

## 4. Load state

1. Fetch every repo of the target: `git -C <checkout> fetch -q origin` for
   each checkout in the playbook's Repos section. Never edit the shared
   checkout.
2. Read `AGENTS.md` of each repo that the run touches, the milestones
   document (`milestonesDoc`), and the files the playbook says to read.
3. Run `node ~/Dev/factory/tools/factory-state.mjs <target>`. Its JSON is the
   state: `active` milestone, `candidates` in work order, `recent`,
   `triage`, `mzList`, `carryOver`. Do not repeat these queries with `gh`.
4. Run the playbook's queue command, if the Queue section names one. When it
   disagrees with `factory-state.mjs`, the queue command wins. File an issue
   on `michellzappa/factory` that says what differed.
5. For each repo: `git -C <checkout> log origin/main --since=24.hours --oneline`.
   Do not redo what landed.
6. In each app repo with a changelog: `node vendor/factory/changelog.mjs --behind`.
7. Start the report:
   `node ~/Dev/factory/tools/factory-state.mjs <target> --report-skeleton > /tmp/factory-report-<target>.md`.
   Add each result to it as you go.

## 5. Milestone review (when one is due)

A milestone review is due when a milestone that is not `Later` or gated has
no open issues (`milestones` in the state, `open: 0`). Do standard §4,
"Milestone review", steps 1 to 8, on the `deep` tier. It comes before
carry-over and new work. If the prompt asked only for the review, go to
step 11 after it.

## 6. Carry-over

Do standard §5 step 5 before new work:

- Each open factory PR (`carryOver.factoryPRs`): red CI, fix it on the same
  branch; review comments from mz, answer them on the same branch; green,
  merge it (step 8.7).
- `carryOver.review` issues whose PRs all merged: close each with the merge
  commits in a comment.
- `carryOver.staleBuilding`: remove `agent:building`, comment the state of
  the branch.
- An issue with `needs-decision` where mz answered (a comment from
  `michellzappa`, or the workspace when you have the connector): write the
  answer into the body, swap `needs-decision` for `ready-for-agent`.

## 7. Intake and triage

First the intake ([standards/intake.md](standards/intake.md)):

- `intake.stray`: move each stray issue to the tracker (intake §3).
- `intake.security`: queue one question per report, details stay private
  (intake §4, rule 6).
- Each source in `intake.sources` with `by: "run"`: read up to 5 new items
  and do intake §4 for each. A source the harness cannot read (no connector):
  skip it and put it first in the report.

Then take the issues in `triage` with `take: true` (at most 5). Do standard §6
for each, on the `deep` tier: close as fixed, rewrite as a ready spec with
one `model:*` label, queue a question (step 9), or label `ready-for-human`.
Give each one a milestone with the comment
`Default chosen: <milestone>, because <reason>. mz can overrule.`

## 8. Work the issues

Take `candidates` from the top. For each issue, until the budget stops you
(step 10):

1. **Claim.** `gh issue edit <N> -R <repo> --add-label agent:building`.
2. **Worktree.** Use the path in `worktrees` for the repo. Make it once,
   then reuse it. For a PR target:

   ```sh
   W=<worktree path>; B=<branchPrefix><N>-<slug>
   [ -d "$W" ] || git -C <checkout> worktree add --detach "$W" origin/main
   git -C "$W" fetch -q origin
   git -C "$W" status --short --branch
   git -C "$W" checkout -q -B "$B" origin/main && git -C "$W" clean -qfd
   ```

   Check `git status` first: no rebase or merge in progress. The playbook's
   Worktrees section adds setup commands. A land-queue target (Starlings)
   uses its own commands in Worktrees.
3. **Check the body.** Re-locate each file and line on `origin/main`. If
   `git log` shows it fixed, close it with the commit.
4. **Build.** Do the numbered steps of the issue on every platform the
   target ships, or say in the PR why a platform has none. Change only the
   files and platforms the issue names; anything more is a new issue.
   Install dependencies inside your own worktree (the playbook's lockfile
   install). Never symlink `node_modules`, or any other path, to a place
   outside the worktree, and never write to the shared checkout. Add a changelog
   update file per visible change (`standards/changelog.md`). Update the docs
   the change makes stale. Human-facing copy follows the humanizer rules in
   `~/.claude/skills/humanizer/SKILL.md` (a plain file; read it with your
   file tool). If that file is missing, do not ship the copy: queue a
   question (step 9).
5. **Gate.** For each changed path, run the `gate` of each rule in `gates`
   whose `match` hits it (in the worktree; a rule with `repo` only in that
   repo). `gate: null` means CI is the only gate. Heavy builds go through
   `remote-build '<command>'` or CI, never on mz's laptop. A gate that fails
   twice: stop the issue and escalate (standard §8). Never commit around a
   red gate.

   The run session runs each gate, never the build session. Commit first,
   then run it in the background and wait for its end, with no polling:

   ```sh
   node ~/Dev/factory/tools/run-guard.mjs gate --issue <N> --dir "$W" -- <gate>
   ```

   It prints only the result and the last lines of a failure. On a failure,
   start a fresh build session with those lines and the path of the log.
   Never wake the old one: it pays for its whole context again. Several
   issues on one commit stack: `--issue <N>,<M>`.

   **Gate before review.** A change to app code is compiled before a
   reviewer reads it. On a PR target CI does it, and `review.mjs` refuses a
   PR that is not green (exit 3). On a land queue the gate does it, and the
   guard refuses a review session without a green gate.
6. **Commit and push.** Stage by path (`git add <paths>`), never `-a` or
   `.`. One commit per issue per repo, in the style of the repo's
   `git log`. The body names the issue, lists defaults chosen, and ends with
   the attribution trailer of your harness. Then:
   - `shipPath: "pr"`: `git push -u origin "$B"`, then
     `gh pr create -R <repo> --head "$B" --title "<the change, as a person sees it>" --body-file <file>`.
     The body: what changed for a person; `Fixes <tracker>#<N>` (the last PR
     of the issue) or `Part of <tracker>#<N>`; the gates that ran; defaults
     chosen; the merge order for a change across repos.
   - `shipPath: "land-queue"`: the playbook's Ship path section.
7. **Wait, score and merge.** Wait in one shell call:
   `node ~/Dev/factory/tools/pr-checks.mjs <repo> <PR> --watch`. It works
   with every GitHub token, also a fine-grained one that cannot read check
   runs. If it says that no checks are reported yet, run `sleep 30` and the
   command again. Red: fix it on the same
   branch and push again, before any other issue. Green: score the risk
   (standard §9, Risk):

   ```sh
   node ~/Dev/factory/tools/blast-radius.mjs <repo> <PR> --label
   ```

   - `low`: merge after the reviewer passes.
   - `medium`: merge after the reviewer passes only when the target's
     `deployCheck` lists the repo. Then the post-deploy check with
     automatic revert runs after the deploy (step 8.10). Else leave the PR
     open with `agent:review`.
   - `high`: never merge. Queue the question (step 9) with the PR link, the
     score and its reasons.

   **Review** (standard §9, Review). For a `low` or `medium` PR, run the
   independent reviewer. `<author>` is the harness and model id that built
   the change (`claude:<model id>`, `pi:<model id>`):

   ```sh
   node ~/Dev/factory/tools/review.mjs <repo> <PR> --issue <tracker>#<N> \
     --author <harness>:<model id> --post --ledger-out /tmp/review-<PR>.json
   ```

   The tool picks the reviewer from `ops/harnesses.json`, gives it only the
   diff, the issue spec and the repo's `AGENTS.md`, and posts the verdict
   as one PR review comment. Exit 0 is a pass. Exit 1 is a fail. Exit 2 is
   no verdict: run it once more, then treat it as a fail.

   - Pass: go on to the merge.
   - First fail: give the findings to the author (the build step, on its
     tier), fix them on the same branch, push, wait for CI, and review
     again. One round only.
   - Second fail: do not merge. Label the issue `agent:failed` and comment
     the PR link.
   - Send each verdict to the ledger (step 9):
     `ssh mz-mini /opt/homebrew/bin/node Dev/factory/tools/ledger.mjs append - < /tmp/review-<PR>.json`.

   Merge: `node ~/Dev/factory/tools/merge.mjs <repo> <PR>`. It reads the
   checks, the review and the risk itself and refuses when one of them says
   no. Never call `gh pr merge`, and never write your own merge script.
   Exit 1 is a refusal: do what it says. `--mz-yes "<words>"` is only for a
   PR that mz approved by name. It never covers a red check. Merge sibling PRs in the order the
   playbook gives, each after the one before it is on `main`. A PR you
   cannot make green: leave it open, label the issue `agent:failed`, comment
   the PR link and the exact error.
8. **Labels.** Merged: remove `agent:building` (the merge closes the issue).
   PRs still open: swap to `agent:review`. Only a hand test left: swap to
   `ready-for-human` with the exact step.
9. **Ledger.** Append one line per attempt (standard §8, Ledger):

   ```sh
   echo '{"date":"<YYYY-MM-DD>","target":"<target>","repo":"<repo>","issue":<N>,"tier":"<tier>","harness":"<harness>","model":"<model id>","outcome":"merged","gateAttempts":1}' \
     | ssh mz-mini /opt/homebrew/bin/node Dev/factory/tools/ledger.mjs append -
   ```

   On mz-mini itself, pipe it to `node ~/Dev/factory/tools/ledger.mjs append -`.
   Add `tokens`, `turns` and `wallSeconds` only when your harness reports
   them. Never put a title or body in the line. If the append fails, say so
   in the report.
10. **Deploy.** For what deploys from `main` (playbook, Deploy and release),
    check the deploy job and that the live service answers. After a
    `medium` merge or land, and after its deploy job passed, run the deploy
    check (standard §9, Deploy check) from the repo's worktree:

    ```sh
    git -C "$W" fetch -q origin && git -C "$W" checkout -q --detach origin/main
    node ~/Dev/factory/tools/deploy-check.mjs <repo> --dir "$W" --expect <commit> \
      --revert --issue <tracker>#<N>
    ```

    `<commit>` is the merge commit
    (`gh pr view <PR> -R <repo> --json mergeCommit -q .mergeCommit.oid`), or
    the landed commit on `origin/main` for a land queue.

    - Exit 0: done.
    - Exit 1: the check failed and the tool reverted the change. It labels
      the issue `agent:failed`. Wait for the revert PR's CI and merge it
      when green, with no score and no review. A land queue lands the
      `ship/revert-<sha>` branch itself: wait for `landed`. Put the
      failure first in the report, with the failed URLs and the revert
      link. If the tool says `REVERT FAILED`, revert by hand on the same
      ship path.
    - Exit 2: fix the input or the checkout and run it again.
    - Exit 3: the repo has no deploy check. A `medium` PR must not have
      merged (step 8.7).

## 9. Questions

Ask nothing in the session. For a choice that only mz can make (standard
§2), queue it on the issue:

```sh
gh issue edit <N> -R <repo> --add-label needs-decision --remove-label agent:building
gh issue comment <N> -R <repo> --body-file <file>
```

The comment starts `Question for mz:`, then the question, 2 to 4 options,
your recommendation and why. Push nothing half-done. One open question per
issue. When `connectors` is true and you have the target `workspace`'s
connector, also queue it there with the issue link. Put the count and the
topics in the report.

For a reversible choice, decide it yourself and write
`Default chosen: <choice>, because <reason>. mz can overrule.` in the PR
body and an issue comment.

## 10. Budget

Stop starting new issues when you reach `budget.issues`, `budget.hours`
from the start (step 2), or `budget.tokens` for the whole run. Finish, ship
and merge what is in flight. A run started by the scheduler is also stopped
at `budget.hours` plus one hour.

The guard refuses a new issue past the budget, and names the reason. Do not
look for a way around it: finish, and write the report.

**More budget.** Words of mz such as "code away" or "do all of them" buy one
more budget, counted from now. They never remove the limit:

```sh
node ~/Dev/factory/tools/run-guard.mjs extend --mz "<the words of mz>"
```

The tool looks for the words in a message that mz sent after the last
budget. At the end of that budget, report and stop again.

**Fan-out** (standard §10, Guardrails). Before a step starts more than 5
separate sessions, run a pilot batch and read its result and cost.

**Guardrails per issue** (standard §10, Guardrails). Each issue has the
turn and token limit of its tier in the harness's `limits`. Count the
turns and the tokens your harness reports for the issue, build steps and
fixes included. When an issue reaches either limit:

1. Stop work on it at once. Push nothing half-done.
2. Label it `agent:failed`, remove `agent:building`, and comment the limit
   it hit, the turns and tokens used, the state of the branch, and a split
   of the rest into smaller issues. The next triage files the split. Never
   start the same issue again whole.
3. Write the ledger line with outcome `failed`, `turns` and `tokens`.
4. Go on to the next issue if the run budget allows.

A harness that cannot count its tokens counts its turns, and stops at the
turn limit. Never merge a `high` PR yourself (step 8.7), also not after mz
said yes in the session: mz's answer goes on the issue, and the next run
merges.

## 11. Report

Fill the skeleton from step 4.7 in the order of standard §10. Failures and
skipped steps come first. Name the harness and the model of the session in
the first line. Write in words, not issue numbers; a link may follow a line.

- `connectors` true and the workspace connector works: post it to the
  target `workspace` as one message to mz.
- Else: write it to `report.fallback`, with `<target>` and the date filled
  in (`mkdir -p ~/Dev/factory-reports` first). Its first line says that it
  did not reach the workspace, and why.
- If `~/Dev` does not exist (a cloud agent), the report is the last message
  of the session.

## 12. Clean up

- Park each factory worktree detached on `origin/main`:
  `git -C "$W" checkout -q --detach origin/main`.
- Remove any other worktree the run made: `git worktree remove <path>`, no
  force.
- Leave no factory PR red. Leave no issue with `agent:building` that nobody
  works on.

## Change the rules

A rule that is wrong or missing is a PR on `michellzappa/factory`. Put the
proposed change in the report. Never change a rule in a harness's own files
(a skill, a scheduled task, a prompt).
