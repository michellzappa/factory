# Target: Septena

Follow [../standards/factory.md](../standards/factory.md). This file holds
only the slots and what is different for Septena.

## Trigger words

"septena" or "septask", or the working directory is `~/Dev/septena` or
below it.

## Repos

| Repo | Role | Checkout | Public |
| --- | --- | --- | --- |
| `septena/septena` | Tracker and app: Apple apps, Android, web, Worker (`backend/`), Rust core (`core/`) | `~/Dev/septena/septena` | **Yes (MIT)** |
| `septena/site` | septena.app. Its issues are a second tracker in the same queue. | `~/Dev/septena/site` (`SITE_DIR`) | No |

The block below is the machine-readable part of this section. `tools/factory-state.mjs` reads it.

```json factory-target
{
  "public": false,
  "tracker": "septena/septena",
  "issueRepos": [
    "septena/septena",
    "septena/site"
  ],
  "codeRepos": [],
  "milestonesDoc": "docs/ROADMAP.md",
  "labels": {
    "needs-decision": "needs-decision",
    "ready-for-human": "ready-for-human",
    "security": "security",
    "workflow": []
  },
  "first": [],
  "branchPrefix": "wt/factory-",
  "shipPath": "pr",
  "mergeMethod": "squash",
  "worktrees": {
    "septena/septena": "~/Dev/septena/worktrees/septena-factory",
    "septena/site": "~/Dev/septena/worktrees/site-factory"
  },
  "gates": [
    {
      "match": "^backend/",
      "gate": "cd backend && pnpm install --frozen-lockfile --silent && ./node_modules/.bin/tsc --noEmit",
      "test": "cd backend && pnpm test"
    },
    {
      "match": "^web/",
      "gate": "cd web && pnpm install --frozen-lockfile --silent && pnpm build"
    },
    {
      "match": "^(Septena|SeptenaCore|SeptenaCoreTests|SeptenaWidgets|SeptenaWatch|SeptenaWatchComplication|ShareExtension)/|^project\\.yml$",
      "gate": "scripts/build.sh SeptenaMac 'platform=macOS'"
    },
    {
      "match": "^android/",
      "gate": "cd android && JAVA_HOME=$HOME/opt/jdk-21 ./gradlew -q assembleDebug",
      "test": "cd android && JAVA_HOME=$HOME/opt/jdk-21 ./gradlew -q testDebugUnitTest"
    },
    {
      "match": "^changelog/",
      "gate": "node vendor/factory/changelog.mjs --check"
    },
    {
      "repo": "septena/site",
      "match": ".",
      "gate": "npm run build"
    }
  ],
  "workspace": "septena",
  "report": {
    "channel": "workspace",
    "fallback": "~/Dev/factory-reports/<target>-<YYYY-MM-DD>.md"
  },
  "riskPaths": [
    {
      "repo": "septena/septena",
      "match": "^backend/.*(migrations?/|\\.sql$)|^backend/wrangler\\.toml$",
      "why": "backend migrations and deploy config"
    },
    {
      "match": "(auth|sign-?in|login|passkey)",
      "why": "auth and sign-in"
    },
    {
      "match": "(entitlement|subscription|paywall|storekit|billing|paid[-_]?sync)",
      "why": "entitlements and paid sync"
    },
    {
      "repo": "septena/septena",
      "match": "^registry/(plans|entitlements?|pricing)[^/]*\\.json$",
      "why": "plans and prices in the registry"
    },
    {
      "repo": "septena/septena",
      "match": "^registry/",
      "level": "medium",
      "why": "registry changes that deploy"
    }
  ],
  "deployCheck": {
    "tries": 20,
    "delaySeconds": 30,
    "checks": [
      {
        "repo": "septena/septena",
        "url": "https://api.septena.app/health",
        "commit": "commit"
      },
      {
        "repo": "septena/site",
        "url": "https://septena.app/health.json",
        "commit": "commit"
      }
    ]
  },
  "mediumMerge": ["septena/septena"],
  "modelFloor": {
    "code": "small",
    "docs": "small"
  },
  "budget": {
    "issues": 5,
    "hours": 2,
    "tracks": 1,
    "tokens": 30000000
  },
  "intake": [
    {
      "source": "tasks",
      "system": "septena",
      "project": "aq3ts8",
      "by": "intake",
      "why": "Septena project Septena in the Apps area. Its GitHub repo is the tracker."
    },
    {
      "source": "inbox",
      "workspace": "septena",
      "by": "planned",
      "issue": "https://github.com/envisioning/starlings/issues/1507"
    }
  ]
}
```

Read before work: `CLAUDE.md`, `AGENTS.md`, `docs/README.md` (planning
rules), `docs/ROADMAP.md`, the ADRs and spec each issue names, and
`$SITE_DIR/AGENTS.md` for site work.

## Platforms

iPhone, iPad, Mac, watch, Android, web.

## Labels

Standard labels. `needs-mz` is gone: it became `needs-decision` and
`ready-for-human` ([the migration](../docs/migration-2026-12.md)).

- Each issue also has one `track:<name>` label (`docs/ROADMAP.md`). Triage
  adds it.
- `roadmap`: the issue shows on septena.app/roadmap. Adding it needs copy in
  the site repo `content/roadmap.json`.
- `spec`, `adr`: planning records (`docs/README.md`).
- Security label: `security`.

## Milestones

- Document: `docs/ROADMAP.md` (tracks and milestones). It has no `Later`
  milestone and no gates yet.
- Extra review steps:
  1. **Specs to tickets.** When a milestone's blockers close, read each of
     its issues that is still in spec shape against the code that exists now.
     Rewrite it as a build ticket (standard §3) and label it
     `ready-for-agent`.
  2. **Doc freshness.** A spec whose phases all closed: set its status to
     `shipped — historical` and update `docs/README.md`. A doc that the code
     contradicts: open an issue. Do not rewrite it silently.
  3. **Expired open questions.** A `needs-decision` "Decide: open questions …"
     issue with no comment from mz for 7 days: the defaults are final. Mark
     the spec's open-questions table "Decided (default, <date>)", close the
     issue with a comment, list it in the report.
- A finished spec or ADR follows `docs/README.md`: status line, index row,
  open-questions table with defaults, one issue per phase in the right
  milestone with its track label.

## Queue

No queue script. Use the standard `gh issue list` for `septena/septena` and
`septena/site`. Site issues join the queue after the app issues of the same
milestone. A site issue that needs an app change waits until that change is
on the app's `main`.

## Worktrees

- App: `~/Dev/septena/worktrees/septena-factory`, made once with
  `scripts/wt-new`, then reused.
- Site: `~/Dev/septena/worktrees/site-factory`. Make it with
  `git -C "$SITE_DIR" worktree add --detach ../worktrees/site-factory origin/main`.
  Clone the packages with `cp -cR "$SITE_DIR/node_modules" <worktree>/`
  (APFS clone; a symlink breaks the Next build). Run `npm ci` only when
  `package-lock.json` differs from the checkout's. The site uses **npm**, not
  pnpm.
- Backend: when `backend/node_modules` is missing, symlink the frozen
  checkout's copy:
  `ln -s /Users/mz/Dev/Septena/septena-mcp-gateway/node_modules backend/node_modules`.
  Never `pnpm install` there without mz's yes.

## Gate

| Change | Local gate | CI |
| --- | --- | --- |
| Swift | `scripts/build.sh SeptenaMac 'platform=macOS'` through `remote-build`. Never the iOS schemes (watchOS runtime gap). | Yes |
| `backend/` | `cd backend && ./node_modules/.bin/tsc --noEmit` | Yes, and deploys |
| `core/` | None. No machine has Rust. Never install it. | `core.yml` is the gate |
| Android, web | None | Yes |
| Site | `npm run build` | `site.yml` |
| Docs only | None | Yes |

When the Mac build cannot find a file, run `xcodegen generate` and commit the
project in its own commit. Report which builds ran.

Gates standard ([gates](../standards/gates.md)): migrated in `septena/septena`
(#1144, 2026-12-05). `scripts/verify` (`--staged`, `--changed`, `--only <area>`)
is the one gate: the pre-commit and pre-push hooks (`.githooks`, set
`core.hooksPath` once per clone) and the CI check jobs run it. Areas: lint,
changelog, docs, secrets, backend, web, apple, android, core. gitleaks runs in
`secrets.yml`; docs freshness warns until `SEPTENA_DOCS_STRICT=1`. `core.yml`
keeps its own steps. Not migrated: `septena/site` (checks in `site.yml` and the
`prebuild`). CI shape already follows §8 (`mz-mini`, `main` never cancelled).

## Ship path

PR, merged by the agent when green. `main` has a ruleset that refuses direct
pushes (2026-11-27).

- Branch: `wt/factory-<N>-<slug>`. The repo allows no other branch prefix.
- **Never `gh pr merge --auto`** here: it merges at once.
- Risk (mz, 2026-12-10): a `registry/` change is `medium`; plans and prices
  in the registry, auth and sign-in, and entitlements stay `high`.
  `septena/septena` is in `mediumMerge`: a `medium` PR merges on green CI and
  a passing review. `https://api.septena.app/health` reports the live commit
  (`commit`, #1843), so after a merge that deploys the Worker, check that the
  Deploy job passed and run `deploy-check.mjs` (which reverts on a failure).
- Site: the same, with its own `Fixes septena/site#N`.
  `https://septena.app/health.json` reports the live commit, so a `medium`
  site PR merges on green CI and a passing review, and `deploy-check.mjs`
  reverts it when the deploy does not go live. Wait for the `site.yml` run on
  `main` before the check. A docs-only merge starts no deploy: do not run the
  check for it.

## Deploy and release

- A merge that changes `backend/` or `registry/` deploys the Worker from CI
  (`backend.yml`). Check that the Deploy job passed. Do not wait for mz.
- A merge to the site's `main` deploys the site (`site.yml`). If the deploy
  job cannot run, deploy as the site's `AGENTS.md` says. Check the changed
  page on https://septena.app.
- A change that must not be live yet does not go on `main`.
- Store releases, the Mac release and `ENTITLEMENT_ENFORCE` stay mz's. Never
  switch mz's connector to the backend (M1.9).
- Android ships through the shared workflow ([release](../standards/release.md)):
  a release tag puts the bundle on open testing. Septena also offers a direct
  APK, so a job of its own runs the tests, builds the APK with the release key
  and adds it to the GitHub release.

## Versioning

Migrated to [the versioning standard](../standards/versioning.md) in
`septena/septena` (#1142, 2026-12-05): the root `VERSION` file and the
vendored `vendor/factory/version.mjs`; `scripts/cut-release.sh` cuts one
`vX.Y.Z` tag for Mac, Android and TestFlight (dry run unless `--ship`); the
release commit lands through a `wt/release-X.Y.Z` PR (main refuses pushes).
Allowed difference: the Rust core keeps its own line, tags `core-vX.Y.Z`.

## Store

Follows [../standards/store.md](../standards/store.md), with these
differences:

- Listing file: `septena/studio` `docs/APPSTORE-SEPTASK.md` and
  `docs/PLAYSTORE.md` (two files, the path stays until the adoption issue
  merges them). Panels: `septena/studio` `appstore/`.
- Not yet migrated: fastlane `deliver` uploads the App Store listing; Play
  has no upload tool; "What to Test" is a constant in
  `scripts/testflight-distribute.mjs`; Play phone panels are 1080 x 2156; no
  TestFlight age watch. See the adoption issue.

## Site

`septena/site` is the reference for [the site standard](../standards/site.md). Differs: the scheduled agent access check fails a run every 6 hours, not one issue per incident (septena/site#226). The site uses npm, not pnpm.

## Changelog

`changelog/updates/` in `septena/septena`. The site renders it.

## Feedback

[The feedback standard](../standards/feedback.md). Septena is the reference.
Not migrated: `Get help` on error notices (#677); no §7 loop.
See the adoption issue.

## Telemetry

[The telemetry standard](../standards/telemetry.md). The apps send no usage
batch (retired 2026-11). Not migrated: the site loads `plausible.io`
directly; event names are inline and `CTA_GOALS` is a hand copy; no
`/api/diagnostics`. The retired telemetry routes are gone (septena#1199); the
tables stay until mz decides. See the adoption issue.

## Operations

[The operations standard](../standards/operations.md). Backups run daily to `septena-backups` (ENAM) with a passed restore test
(septena#1200, #1202). `https://api.septena.app/health` reports the live commit
(septena#1843) and is wired into `deployCheck`. Not migrated: backups are not
encrypted and sit in the same account; D1 has only Time Travel; no operator
digest, no cost watch, no runbook, no `dns.md`. See the adoption issue.

## Privacy

[The privacy standard](../standards/privacy.md). Not migrated: no register; `Septena/App/PrivacyInfo.xcprivacy` declares no collected data; the privacy contact is a personal address; `GET /v1/export` is spec only; Data Safety answers live in septena/studio; no `docs/data-requests.md`. See the adoption issue.

## House documents

[The house standard](../standards/house.md). Septena is the model for `/house/language` and `/strategy`. Not migrated: `/house/readme` points to App Store files that moved to `septena/studio`; `/brand/*` is Septena Life material marked current (Septena Life is gone since 2026-12-09); no `/research/`. See the adoption issue.

## Questions

Workspace `septena` (septena.starlings.work). Default chosen 2026-12-04 (factory#106): Septena's own
workspace, as standard §13 says for each target; it replaces the interim
Starlings HQ. mz can overrule.

## Report

Workspace `septena`. Fallback: the file in the block (standard §13).

## Budget

5 issues or 2 hours. One track.

## Model floor

- App code (Swift, Android, web): `model:standard`, or `model:small` for a
  small change (standard §3). `core/` (Rust, every platform uses it):
  `model:standard`.
- `model:deep`: `backend/` migrations, auth and sign-in, entitlements and
  paid sync, plans and prices in the registry, and any change to both repos.
- `model:small` also for docs and for site copy and pages.

## Intake

Follow [the intake standard](../standards/intake.md). The sources are the `intake` field above. Septena tasks in the project Septena (Apps area) go through the intake job ([INTAKE.md](../INTAKE.md)), not the run.

- **Answered thread** with no linked issue: open the build ticket with mz's
  choice, attach the issue to the task as a GitHub-issue artifact, set the
  end state `decomposed`, note `Tracked in <url>`.
- **Untriaged task:** shipped already, set the end state `needs_verify` with
  what to check; tracked already, attach the issue; clear, open a ticket in
  the right milestone and attach it; needs a product call, append one
  question turn with 2 to 4 options.
- **Linked issue closed** (`decomposed`): set `needs_verify` with how it
  closed. Do not claim it. Not counted in the 5.

## Never

- Strategy, pricing or positioning in `septena/septena`. It is public.
- "Septask" or "Septena Life" in user-facing text or new docs. The app is
  **Septena**, a todo app only. Septena Life is gone (mz, 2026-12-09): close
  Life-only issues as not planned and keep no constraint only for it.
- Commit, push or deploy from `~/Dev/Septena/septena-mcp-gateway` (frozen).
- Commit `.dev.vars` or a secret value.
- Do an "(mz)" issue. Prepare only what it asks for.
