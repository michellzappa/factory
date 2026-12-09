# Target: Starlings

Follow [../standards/factory.md](../standards/factory.md). This file holds
only the slots and what is different for Starlings.

## Trigger words

"starlings", or the working directory is under `~/Dev/Starlings`.

## Repos

| Repo | Role | Checkout | Public |
| --- | --- | --- | --- |
| `envisioning/starlings` | Tracker and code (Mac, iOS, web, Worker) | `~/Dev/Starlings/starlings` | No |

The block below is the machine-readable part of this section. `tools/factory-state.mjs` reads it.

```json factory-target
{
  "public": false,
  "tracker": "envisioning/starlings",
  "issueRepos": [
    "envisioning/starlings"
  ],
  "codeRepos": [],
  "milestonesDoc": "docs/MILESTONES.md",
  "labels": {
    "needs-decision": "needs-decision",
    "ready-for-human": "ready-for-human",
    "security": "area:security",
    "workflow": [
      "needs-info"
    ]
  },
  "first": [],
  "branchPrefix": "ship/factory-",
  "shipPath": "land-queue",
  "mergeMethod": "land-queue",
  "worktrees": {
    "envisioning/starlings": "~/Dev/Starlings/starlings/.claude/worktrees/factory"
  },
  "gates": [
    {
      "match": ".",
      "gate": "pnpm verify:changed"
    }
  ],
  "workspace": "hq",
  "report": {
    "channel": "workspace",
    "fallback": "~/Dev/factory-reports/<target>-<YYYY-MM-DD>.md"
  },
  "riskPaths": [
    {
      "match": "(^|/)migrations?/",
      "why": "D1 migrations"
    },
    {
      "match": "(auth|sign-?in|login|workspace[-_]?access|membership|account-move)",
      "why": "sign-in and workspace access"
    },
    {
      "match": "^scripts/(land-queue|land-status|cut-release|release-notes|check-release-green|setup-release-secrets|deploy-fleet|android-release)",
      "why": "the land queue and release scripts"
    },
    {
      "match": "(billing|stripe|payment|subscription|entitlement)",
      "why": "billing"
    },
    {
      "match": "^packages/contracts/src/work-items\\.ts$",
      "why": "the agent:* board columns (product code)"
    }
  ],
  "deployCheck": {
    "tries": 90,
    "delaySeconds": 30,
    "checks": [
      {
        "repo": "envisioning/starlings",
        "url": "https://hq.starlings.work/api/health",
        "commit": "build"
      },
      {
        "repo": "envisioning/starlings",
        "url": "https://envisioning.starlings.work/api/health",
        "commit": "build"
      }
    ]
  },
  "modelFloor": {
    "code": "standard",
    "docs": "small"
  },
  "budget": {
    "issues": 8,
    "hours": 3,
    "tracks": 2,
    "tokens": 50000000
  },
  "intake": [
    {
      "source": "tasks",
      "system": "starlings",
      "workspace": "hq",
      "project": "Starlings",
      "by": "skill",
      "skill": "starlings-tasks-triage",
      "auto": "mz-mini scheduled task starlings-tasks-triage-auto, hourly"
    },
    {
      "source": "tasks",
      "system": "septena",
      "area": "r8p2",
      "by": "run",
      "why": "Septena area Starlings. Product tasks only: the Sovereign government pilot project is strategy, skip it."
    },
    {
      "source": "screenshots",
      "by": "skill",
      "skill": "desktop-triage",
      "auto": "mz-mini scheduled task desktop-triage-auto, hourly"
    },
    {
      "source": "inbox",
      "workspace": "hq",
      "by": "planned",
      "issue": "https://github.com/envisioning/starlings/issues/1507"
    }
  ]
}
```

Read before work: `AGENTS.md`, `CLAUDE.md`, the area guides `AGENTS.md`
names, `docs/agents/issue-tracker.md`, `docs/agents/triage-labels.md`,
`docs/help/howto/labels-the-board-reads.md`, `docs/BOARD.md`.

## Platforms

Mac, iOS, web. Parity rule in `AGENTS.md`.

## Labels

- Security label: `area:security`.
- `needs-info` keeps its triage-skill meaning: waits on the reporter. A
  question queued for mz gets `needs-decision`.
- **The `agent:*` labels are product code.** They are the columns of the
  Work board in the Starlings app (`packages/contracts/src/work-items.ts`,
  `Sources/WorkItems.swift`, `fixtures/work-items.json`). Setting one moves a
  card that people look at.
- `agent:queued` and `agent:out-of-scope` also exist. The factory never sets
  them. `ready-for-agent` is not `agent:queued`.
- An open issue with no stage label shows as "queued" on the board. That is
  expected for untriaged issues.
- Close dropped work as **not planned**, or the board shows it as done.
- `ready-for-review` exists on the tracker. The factory does not use it.

## Milestones

- Document: `docs/MILESTONES.md`.
- `Later` and every `Later: <theme>` milestone are not picked (standard §4).
- Extra review steps (after standard review step 4):
  1. **Buzz.** Read Buzz's releases since the last review (ADR 0010). A
     capability that changes how an agent joins, or how a person sees what an
     agent did, becomes a child of #1324, in `Later: Buzz compatibility` or a
     launch milestone.
  2. **Claude.** Read Claude's release notes since the last review (ADR 0011).
     A Claude feature that overlaps a Starlings feature gets a decision
     (integrate, or narrow ours) as a child of #1341.

## Queue

`pnpm factory:queue` (`--all`, `--json`). No track rule.

## Worktrees

One worktree, detached, for the land queue:

```zsh
cd ~/Dev/Starlings/starlings && git fetch -q origin
W=~/Dev/Starlings/starlings/.claude/worktrees/factory
[[ -d $W ]] || git worktree add -f $W origin/main
cd $W && git checkout -q --detach origin/main && git reset -q --hard origin/main && git clean -qfd
./scripts/version-env.sh --write-xcconfig
```

## Gate

`pnpm verify:changed` in the worktree, per issue. Never `pnpm verify`: the
land queue runs it. Write all Swift issues first, so one `verify:changed`
builds Xcode once. `git config build.remote true` sends `xcodebuild` to the
mini.

Gates standard ([gates](../standards/gates.md)): the model. `verify:fast` is an extra mode. Not yet migrated: gitleaks runs only in `publish-product`, not in the gate or the pre-commit hook. No Mac jobs in CI: the Apple part of `pnpm verify` runs on the mini through `remote-build`.

## Ship path

**Land queue, not PRs.**

- Commit on the detached HEAD. Push with
  `git push origin HEAD:refs/heads/ship/factory-<YYYY-MM-DD>`.
- Never push `main`. The land queue does, and the pre-push hook refuses it.
- Commit body ends `Fixes #N`. The land closes the issue.
- Wait: `pnpm land:status ship/factory-<date>` until `landed` or `failed`.
  On `failed`, fix what it names and push the branch again.
- If the queue is not running, put that first in the report.

## Deploy and release

- Web and Worker deploy on push to `main` (Workers Builds, the fleet
  deploy). `deployCheck` requests the health of hq and Envisioning and
  compares `build` with the landed commit. The run has no deploy job to
  wait on: run the deploy check right after `landed`; its 90 tries cover
  the build and the fleet rings.
- **The run does not release.** The land queue on mz's Mac cuts the app
  release on its own (`docs/agents/areas/release.md`, "Continuous release
  until the first customer"). Report the `release` row of `pnpm land:status`.

## Versioning

Follows [the versioning standard](../standards/versioning.md); it is the
source. Differences: the release variable is `MEET_RELEASE=1`, and the land
queue on mz's Mac runs the cut without asking (Deploy and release).

## Store

Follows [../standards/store.md](../standards/store.md), with these
differences:

- Stores: TestFlight Public group and the Mac and Android direct download on
  starlingshq.com. No App Store or Play listing yet.
- Notes and the age watch follow the standard already.
- Not yet migrated: no listing file for the TestFlight beta description and
  the download page text; no captures or renderer. See the adoption issue.

## Site

[The site standard](../standards/site.md): `web/marketing`, served by the `starlings-site` Worker and deployed by `deploy-fleet.mjs` (12 smoke tries, rollback). English only. Not migrated: `robots.txt` without `llms.txt`, no live agent access check, `workers_dev: true` (envisioning/starlings#1433).

## Changelog

`changelog/updates/`. Never edit `VERSION` or `CHANGELOG.md`.

## Feedback

[The feedback standard](../standards/feedback.md). Starlings is also the
inbox for every other app. The in-call `Report a bug` goes to the support
line, not GitHub (starlings#1440). Not migrated: the apps cannot read replies; no notice mail; no auto-reply on `contact@`; no §7 loop.
See the adoption issue.

## Telemetry

[The telemetry standard](../standards/telemetry.md). Analytics run only in
the Envisioning workspace; customer workspaces send nothing until the terms
change. Not migrated: the Plausible goals are set by hand, not generated from
`ANALYTICS_EVENTS`. See the adoption issue.

## Operations

[The operations standard](../standards/operations.md). Starlings is the
reference for the digest, the deploy check and the runbook. Not migrated: no
outside uptime check; `SPEND_ALERT_DAILY_TOKENS` unset, so the cost watch
does not run; KV `CALENDAR_TOKENS` and R2 `meet-attachments` have no backup;
no restore test on a schedule; no `dns.md`. See the adoption issue.

## Privacy

[The privacy standard](../standards/privacy.md). Not migrated: no register (`registry/data.json`), the sub-processor and retention tables are typed by hand in `docs/PRIVACY.md` and the page; no in-app account deletion or workspace export; no response time; `DATA_REQUESTS.md` names `contact@envisioning.com`, the pages `contact@starlingshq.com`; no store answers file. See the adoption issue.

## House documents

[The house standard](../standards/house.md). No workspace of its own: it uses HQ. Not migrated: HQ `/house/language` is a draft; HQ has no `/house/readme` and its connector lacks the correction loop; no competitors, social or research documents. See the adoption issue.

## Questions

Workspace: Starlings HQ (`hq.starlings.work`).

## Report

Starlings HQ. Fallback: standard §13, question 1.

## Budget

8 issues or 3 hours. Up to **2 tracks**. If load stays above 8 (`uptime`),
run one gate at a time.

## Model floor

- App code (Swift, `web/`, Worker): `model:standard` at least.
- `model:deep`: D1 migrations, sign-in and workspace access, the land queue
  and release scripts, billing, and the `agent:*` board columns (product
  code, see Labels).
- `model:small` only for docs and copy in one area.

## Intake

Follow [the intake standard](../standards/intake.md). The sources are the `intake` field above. HQ `Starlings` project tasks go through the `starlings-tasks-triage` skill and screenshots through `desktop-triage`, both hourly on mz-mini. The run reads the Septena area Starlings. The support line (every app's inbox) is not readable by a run yet.

## Never

- Never add a UI string in English only. Translations are on again (mz
  ended the pause on 2026-11-17, envisioning/starlings 41bead672). The string
  gates check pt-BR and nl on every commit, so a change that adds or changes
  a web, Mac or iOS string adds its pt-BR and nl text in the same commit.
  Android has no Dutch table: it gets pt-BR only.
