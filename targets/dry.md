# Target: Dry

Follow [../standards/factory.md](../standards/factory.md). This file holds
only the slots and what is different for Dry.

**Status: ready to run, not scheduled.** Dry became a factory target on
2026-12-08. Labels, `docs/MILESTONES.md`, `features.json`, `scripts/verify`,
and `changelog/updates/` are in place. The schedule entry stays off until mz
assigns a daily run window ([ops/schedule.json](../ops/schedule.json)).

## Trigger words

"dry", "bikebags", or the working directory is under `~/Dev/dry`.

## Repos

| Repo | Role | Checkout | Public |
| --- | --- | --- | --- |
| `michellzappa/dry` | Tracker and code: SwiftUI macOS curator (`macos/`), shared taxonomy spec (`spec/`), Next.js static export + Cloudflare Worker (`web/`) | `~/Dev/dry` | Yes |

The block below is the machine-readable part of this section.

```json factory-target
{
  "public": true,
  "tracker": "michellzappa/dry",
  "issueRepos": [
    "michellzappa/dry"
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
    "michellzappa/dry": "~/Dev/.factory/dry"
  },
  "gates": [
    {
      "match": ".",
      "gate": "./scripts/verify --changed"
    }
  ],
  "workspace": "dry",
  "report": {
    "channel": "workspace",
    "fallback": "~/Dev/factory/reports/<target>/<date>.md"
  },
  "riskPaths": [
    {
      "match": "^web/worker/",
      "why": "Public Cloudflare Worker and R2 publish auth boundary."
    },
    {
      "match": "^spec/",
      "why": "Shared taxonomy and bundle schema contract between macOS and web."
    }
  ],
  "deployCheck": null,
  "modelFloor": {
    "code": "small",
    "docs": "small"
  },
  "budget": {
    "issues": 6,
    "hours": 2,
    "tracks": 1,
    "tokens": 30000000
  },
  "intake": []
}
```

Read before work: `AGENTS.md`, `README.md`, `FEATURES.md`, `spec/taxonomy.json`,
and `spec/bundle.schema.json`.

## Platforms

macOS (SwiftUI app `Dry.app` with local `DryCore` and `DryAppUI` SPM
packages) and web (`web/` Next.js 16 static export + Cloudflare Worker on
`dry.michellzappa.com`). Any schema or taxonomy change updates `spec/` and
runs `node scripts/sync-spec.mjs` to keep both platforms synchronized.

## Labels

Standard 18 factory labels on `michellzappa/dry`. Security label: `security`.

## Milestones

- Document: `docs/MILESTONES.md`.
- Milestones track macOS curation and on-device Vision performance, print
  pack prep, and public archive maintenance.

## Queue

Standard `gh issue list` queue on `michellzappa/dry`.

## Worktrees

`~/Dev/.factory/dry`, created off `origin/main` per factory run.

## Gate

| Change | Local gate | CI on the PR |
| --- | --- | --- |
| Any | `./scripts/verify --changed` (spec sync, changelog check, feature map check, Worker syntax check, `tsc`, Next build + postbuild share cards, `swift test`) | `.github/workflows/ci.yml` (`ubuntu-latest` web + factory gates, `macos-15` Swift package tests) |

## Ship path

PR, merged by the agent when CI checks are green (`squash`).

## Deploy and release

- The Cloudflare Worker and static web export deploy with
  `cd web && pnpm build && ./node_modules/.bin/wrangler deploy`.
- `Dry.app` runs locally on mz's Mac (`xcodebuild` Debug build in
  `macos/.derivedData`); no Mac App Store submission exists.
- R2 specimen plates and manifests publish directly from `Dry.app` on mz's
  machine rather than from CI.

## Versioning

Internal unversioned build during personal archive phase; web schema uses
integer `schemaVersion` and `taxonomyVersion` checked by
`scripts/sync-spec.mjs`.

## Store

Not applicable. Dry is distributed on GitHub and `dry.michellzappa.com` and
is not a store app.

## Site

[The site standard](../standards/site.md). Next.js static export served at
`https://dry.michellzappa.com` via Cloudflare Worker `dry-archive` with R2
bucket `dry-media`. Includes build-time `1200x630` JPEG share cards, JSON-LD,
canonical URLs, `sitemap.xml`, `robots.txt`, `llms.txt`, `llms-full.txt`, and
Markdown twins.

## Changelog

`changelog/updates/` checked by `vendor/factory/changelog.mjs`. No in-app
What's New sheet.

## Feedback

GitHub Issues on `michellzappa/dry`; personal curator app has no in-app support
ticket endpoint.

## Telemetry

Not applicable. Personal curator tool and static web archive collect no user
analytics or crash telemetry.

## Operations

- Worker `dry-archive` + R2 bucket `dry-media` on Cloudflare (account
  Centaur Labs).
- Verification scripts: `cd web && node scripts/check-live.mjs` and
  `node vendor/factory/site-check.mjs https://dry.michellzappa.com --core /,/map,/about`.

## Privacy

Raw photos, PhotoKit identifiers, and exact GPS coordinates stay local to
mz's Mac. Published plates strip EXIF metadata and coarsen public coordinates
to a 150-metre grid.

## House documents

[The house standard](../standards/house.md). Workspace slug `dry`.

## Questions

Queue decisions with `needs-decision` on `michellzappa/dry`.

## Report

Workspace `dry`. Fallback: `~/Dev/factory/reports/dry/<date>.md`.

## Budget

Default per-run cap: 6 issues, 2 hours, 1 track, 30,000,000 tokens.

## Model floor

- Code and Swift/ML changes: `model:standard`, or `model:small` for a small
  change (standard §3).
- Worker auth, R2 publish boundary, and shared `spec/` changes: `model:deep`.
- Docs and copy fixes: `model:small`.

## Intake

Follow [the intake standard](../standards/intake.md). The sources are the `intake` field above. None besides GitHub. Turn confirmed bugs and scoped tasks into issues under `docs/MILESTONES.md`. Do not file unrequested features for speculative public accounts or external integrations without mz's approval.

## Never

- Commit raw photos, personal Photos exports, Keychain items, or exact
  home/street GPS coordinates.
- Mirror photographs horizontally or fabricate metadata fields.
- Hand-edit generated `macos/Sources/DryCore/Resources/taxonomy.json` or
  `web/data/taxonomy.json` instead of editing `spec/taxonomy.json`.
- Edit `vendor/factory/` directly in `michellzappa/dry` (sync changes from
  `michellzappa/factory` via `tools/sync.mjs`).
