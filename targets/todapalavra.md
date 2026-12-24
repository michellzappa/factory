# Target: Toda Palavra

Follow [../standards/factory.md](../standards/factory.md). This file holds
only the slots and what is different for Toda Palavra.

**Status: scheduled** (2026-12-09). mz made Toda Palavra a target on
2026-12-07. Labels, GitHub milestones, `docs/MILESTONES.md`, `features.json`,
`scripts/verify` and `changelog/updates/` exist. Its slot is in [ops/schedule.json](../ops/schedule.json).

## Trigger words

"toda palavra", "todapalavra", "palavra", or the working directory is under
`~/Dev/TodaPalavra`.

## Repos

| Repo | Role | Checkout | Public |
| --- | --- | --- | --- |
| `michellzappa/toda-palavra` | Tracker and code: iOS (SwiftUI), Android (Compose), API (Cloudflare Worker and D1), site, store, studio | `~/Dev/TodaPalavra/toda-palavra` | No |

The block below is the machine-readable part of this section. `tools/factory-state.mjs` reads it.

```json factory-target
{
  "public": false,
  "tracker": "michellzappa/toda-palavra",
  "issueRepos": [
    "michellzappa/toda-palavra"
  ],
  "codeRepos": [],
  "milestonesDoc": "docs/MILESTONES.md",
  "labels": {
    "needs-decision": "needs-decision",
    "ready-for-human": "ready-for-human",
    "security": "security",
    "workflow": []
  },
  "first": [],
  "branchPrefix": "factory/",
  "shipPath": "pr",
  "mergeMethod": "squash",
  "worktrees": {
    "michellzappa/toda-palavra": "~/Dev/.factory/todapalavra"
  },
  "gates": [
    {
      "match": ".",
      "gate": "scripts/verify --changed"
    }
  ],
  "workspace": "todapalavra",
  "report": {
    "channel": "workspace",
    "fallback": "~/Dev/factory-reports/<target>-<YYYY-MM-DD>.md"
  },
  "riskPaths": [
    {
      "match": "^api/src/",
      "why": "the API: Amém counts, install IDs, the share pages"
    },
    {
      "match": "^api/(migrations|seed)/|schema",
      "why": "D1 schema and data"
    },
    {
      "match": "(Plus|Paywall|PaywallArt)\\.(swift|kt)$|revenuecat|billing",
      "why": "money: Toda Palavra+ and the paywall"
    },
    {
      "match": "^data/sources/|bible-blivre\\.json$|^scripts/build-bible\\.mjs$",
      "why": "the Bible text (a quote is never edited)"
    },
    {
      "match": "^data/feed/",
      "why": "teaching content that needs evangelical review"
    },
    {
      "match": "^(docs/decisions/|SECURITY\\.md)",
      "why": "ADRs and the security policy"
    }
  ],
  "deployCheck": null,
  "modelFloor": {
    "code": "small",
    "docs": "small"
  },
  "budget": {
    "issues": 6,
    "hours": 3,
    "tracks": 1,
    "tokens": 40000000
  },
  "intake": [
    {
      "source": "tasks",
      "system": "septena",
      "project": "v3y35r",
      "by": "intake",
      "why": "Septena project Toda Palavra in the Apps area. Its GitHub repo is the tracker."
    },
    {
      "source": "file",
      "repo": "michellzappa/toda-palavra",
      "path": "docs/roadmap.md",
      "by": "run"
    },
    {
      "source": "file",
      "repo": "michellzappa/toda-palavra",
      "path": "docs/workplan.md",
      "by": "run"
    },
    {
      "source": "inbox",
      "workspace": "todapalavra",
      "by": "planned",
      "issue": "https://github.com/envisioning/starlings/issues/1507"
    }
  ]
}
```

Read before work: `AGENTS.md`, `docs/learnings.md`, `FEATURES.md`, and the
document that governs the thing the issue changes:

| Change | Read first |
| --- | --- |
| Any UI copy | `docs/copy.md`, `docs/voice.md` (pt-BR, humanizer skill first) |
| Colour, motion, haptics, Aquarela | `docs/design-system.md` |
| Para você feed and ranking | `docs/para-voce.md` |
| Planos, Guardar | `docs/planos.md`, `docs/guardar.md` |
| Paywall, Toda Palavra+ | `docs/business-model.md` §6 |
| API, counts, privacy | `docs/api.md`, ADR 0003 |
| Site and minis | `site/AGENTS.md`, `docs/site.md` |

## Platforms

iPhone and Android. The site is a third surface in `features.json`. Android
is ahead: most iOS work is parity, and the Android code is the reference.
A UI change applies to both apps in the same PR.

## Labels

Standard labels. Security label: `security`. The repo also has the topic
labels `ios`, `android`, `api`, `growth`, `legal`, `research`, `decision`.

## Milestones

- Document: `docs/MILESTONES.md`. Active: iOS parity.
- `Clear the ground` is mz's work in person (trademark, domain, counsel,
  translation licence, publisher): triage labels those issues
  `ready-for-human` or `needs-decision`, never `ready-for-agent`.
- `Public launch` is gated. It opens when mz says the Partner test gate in
  `docs/workplan.md` passed.
- No extra review steps.

## Queue

No queue script. Use the standard `gh issue list`.

## Worktrees

`~/Dev/.factory/todapalavra`, reused. Turn on the hooks once per worktree:
`git config core.hooksPath .githooks`.

## Gate

| Change | Local gate | CI on the PR |
| --- | --- | --- |
| Any | `scripts/verify --changed`: copy lint, secrets, data, haptics, changelog, feature map, then the studio, API and site checks and the iOS and Android builds that the changed paths reach. The app builds go to the mini through `remote-build`. | `checks.yml`: `scripts/verify --changed --no-apps` on Linux |
| `android/`, `data/` | (above) | `android.yml`: `assembleDebug` on the self-hosted runner `mz-mini-toda-palavra`. The runner is often down: a queued `assemble` job is not a failure when the local gate built Android. Say so in the PR. |
| `ios/` | (above) | None yet (#157). |

Gates standard: migrated except docs freshness (toda-palavra#171).

## Ship path

PR, merged by the agent when `checks` is green. Squash. `main` has no
protection: never `--auto`. Do not wait for the Android `assemble` job when
it sits queued and the local gate built Android.

## Deploy and release

- The API deploys by hand: `cd api && pnpm run deploy` (Cloudflare account
  Centaur-Labs). The run deploys a merged API change and then checks the
  route it changed with `curl`. The API has no health route with a commit,
  so `deployCheck` is `null`.
- The site deploys by hand: `cd site && pnpm build && npx wrangler deploy`.
  The run deploys a merged site change.
- **The run never releases.** No TestFlight or Play upload, no store
  submission. There is no release cut yet.

## Versioning

Follows [the versioning standard](../standards/versioning.md): `VERSION` at
the root, `vendor/factory/version.mjs` writes `ios/Version.xcconfig` and the
Gradle values. No release cut script yet (toda-palavra#16).

## Store

[The store standard](../standards/store.md). Not migrated: `store/listing.md`
holds the listing text (pt-BR) and `store/render.mjs` the panels, with no
upload tool. Neither store has a live app. App Store Connect has no app
record yet (#157).

## Site

[The site standard](../standards/site.md). Next static export on the Worker
`toda-palavra-site`, on `workers.dev` until the domain exists (#3). Not
migrated: `llms.txt`, Markdown twins, structured data; the minis trail the
app (#64).

## Changelog

`changelog/updates/`, `version: stamped`, bodies in pt-BR (they show in the
apps' Novidades screen). The in-app bundle is generated; `scripts/verify`
fails when it is stale.

## Feedback

[The feedback standard](../standards/feedback.md). Not migrated: no support
door in the apps (#116).

## Telemetry

[The telemetry standard](../standards/telemetry.md). Migrated (#118): the
registry is `data/telemetry.json` (generated Swift, Kotlin, Zod and the
table in `docs/analytics.md`), one weekly usage batch per phone, MetricKit
and Android exits to `/v1/diagnostics`, server events for share pages,
améns and RevenueCat, a daily prune and rollup cron, and
`node scripts/telemetry-report.mjs` as the reader. Amém counts are product
data, not telemetry. Not followed yet:

- §4 site analytics: the site has no Plausible; the share page is counted
  by the API instead (toda-palavra#187).
- §5 first-run notice: waits for the new onboarding (toda-palavra#186).
- §7 prune failure is a log line, not a mail: the API has no mail sender
  (toda-palavra#178).
- §8 the reader gate is a bearer token on the API, not Cloudflare Access:
  the API has no staff gate. The routes only read.
- §10 store privacy labels: no store record yet (toda-palavra#176).

## Operations

[The operations standard](../standards/operations.md). One service: the API
Worker with D1 (Amém counts, salted install hashes). Not migrated: no backup
or restore test, no uptime check, no deploy check, no cost watch.

## Privacy

[The privacy standard](../standards/privacy.md). Controller: Centaur Labs
OÜ. No accounts; install ID salted and hashed on the server (ADR 0003).
Religious belief is sensitive data (LGPD Art. 11): never link an Amém to a
person. The site has the privacy page. Not migrated: the data register, the
store privacy answers from code. LGPD counsel review is open (#5).

## House documents

[The house standard](../standards/house.md). Workspace `todapalavra`
(todapalavra.starlings.work). Not migrated: voice and design live in the
repo (`docs/voice.md`, `docs/design-system.md`), not in the workspace.

## Questions

Workspace `todapalavra` (todapalavra.starlings.work).

## Report

The `todapalavra` workspace. Fallback: the standard's fallback file (§13).

## Budget

Default (6 issues or 3 hours). One track.

## Model floor

- App code: `model:standard`, or `model:small` for a small change (standard §3). iOS parity work reads the Android
  code as the reference.
- `model:deep`: the API and D1 schema (counts, install IDs, LGPD), money
  (Toda Palavra+, RevenueCat), anything that changes the Bible text or how
  a quote is shown.
- `model:small` also for docs, copy fixes and data checks.

## Intake

Follow [the intake standard](../standards/intake.md). The sources are the `intake` field above. `docs/roadmap.md` and `docs/workplan.md` are plans, not issue lists: only an item for the active milestone becomes an issue, and the file keeps the item with the link. The `todapalavra` workspace holds ideas and partner work: the run does not read it.

## Never

- Edit the Bible text, or a quote inside quotation marks
  (`docs/voice.md` §5). Regenerate bundles with `scripts/build-bible.mjs`.
- Ship teaching content (studies, plans, devotionals, feed items) as
  reviewed. Content changes go to a PR with `needs-decision` for the
  evangelical review (#44, #137).
- Link an Amém, a count or an install ID to a name, phone or contact.
- Seed fake améns in the live API, or show a count below 3.
- Copy that sells blessings or ties payment to faith (`docs/voice.md` §9).
- Create store records, buy the domain, or contact a partner, church or
  publisher. Those are mz's.
- Edit `VERSION` or `vendor/factory/` by hand.
