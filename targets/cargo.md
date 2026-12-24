# Target: Cargo

Follow [../standards/factory.md](../standards/factory.md). This file holds
only the slots and what is different for Cargo.

**Status: scheduled** (2026-12-09). Labels, the GitHub milestones and
`docs/MILESTONES.md` exist. Its slot is in [ops/schedule.json](../ops/schedule.json).

## Trigger words

"cargo", "cargo factory", or the working directory is under
`~/Dev/House/cargo`.

## Repos

| Repo | Role | Checkout | Public |
| --- | --- | --- | --- |
| `michellzappa/cargo` | Tracker and code: Mac resident, iPhone app, Apple TV app, `cargoctl`, `cargo-mcp`, CargoRemoteKit | `~/Dev/House/cargo` | **Yes** |

The block below is the machine-readable part of this section. `tools/factory-state.mjs` reads it.

```json factory-target
{
  "public": true,
  "tracker": "michellzappa/cargo",
  "issueRepos": [
    "michellzappa/cargo"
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
    "michellzappa/cargo": "~/Dev/.factory/cargo"
  },
  "gates": [
    {
      "match": ".",
      "gate": "node Vendor/factory/features.mjs --check"
    },
    {
      "match": "^Packages/CargoRemoteKit/",
      "gate": "if [ \"$(hostname -s)\" = Mini ]; then swift test --package-path Packages/CargoRemoteKit; else echo 'not mz-mini: CI runs swift test'; fi"
    },
    {
      "match": "^(Sources/|Tests/|Resources/|Packages/|project\\.yml$)",
      "gate": null,
      "ci": "build.yml on the mz-mini runner: on a PR a Debug build and tests of each platform that the change reaches; on main the Release build and every platform"
    }
  ],
  "workspace": "hq",
  "report": {
    "channel": "workspace",
    "fallback": "~/Dev/factory-reports/<target>-<YYYY-MM-DD>.md"
  },
  "riskPaths": [
    {
      "match": "(pairing|token|TheaterPathPolicy|RemoteAuth|/v1/commands)",
      "why": "pairing, tokens and the remote API auth"
    },
    {
      "match": "^Packages/CargoRemoteKit/Sources/",
      "why": "the wire types in CargoRemoteKit and their mapping"
    },
    {
      "match": "keychain",
      "why": "Keychain code"
    },
    {
      "match": "(trash|clean-?up|purge|deletion|delete)",
      "why": "automatic deletion (Put.io trash, library clean-up)"
    }
  ],
  "deployCheck": null,
  "mediumMerge": [
    "michellzappa/cargo"
  ],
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
      "project": "pmhtyn",
      "by": "intake",
      "why": "Septena project Cargo in the Apps area. Its GitHub repo is the tracker."
    },
    {
      "source": "notes",
      "note": "Cargo Bugs",
      "by": "planned",
      "issue": "https://github.com/michellzappa/factory/issues/121",
      "why": "Shared with mz's partner: text and screenshots. Read by hand on mz-mini today."
    }
  ]
}
```

Read before work: `AGENTS.md` (build, traps, title logic, shelves),
`docs/MILESTONES.md`, and the document that governs the thing the issue
changes:

| Change | Read first |
| --- | --- |
| UI on any surface | `PLAN.md` "Surfaces (app map)" |
| A feature on a surface | `features.json` and [feature-map.md](../standards/feature-map.md) |
| The player, streams, remote control | `REMOTE_PLAYER_PLAN.md` |
| IMDb Lite, Discover, title pages | `IMDB_LITE_PLAN.md`, `AGENTS.md` "Title logic" |
| A command, route or snapshot type | `AGENTS.md` "Title logic" (CargoRemoteKit owns the wire) |

`PLAN.md` "Milestones" is the history of the first build. The factory reads
only `docs/MILESTONES.md`.

## Platforms

Mac (resident and client), iPhone, Apple TV, and the CLI (`cargoctl` and
`cargo-mcp`). `PLAN.md` "Surfaces (app map)" gives each surface one job. A
feature goes only to the surfaces whose job needs it. That map, not
standard §8 parity on every surface, sets the scope of an issue. A PR that
adds UI outside the map explains why and updates the map in the same PR.

Every change to a feature on a surface updates its row in `features.json`
and runs `node Vendor/factory/features.mjs --write` in the same commit.
`partial` and `planned` need a ref to an open issue (`cargo#N`).

## Labels

Standard labels. Security label: `security`.

## Milestones

- Document: `docs/MILESTONES.md`. Active: Reliable playback.
- `Later` is not picked.
- `Verify shipped` holds old issues whose features `features.json` marks as
  `ships`. They carry `needs-triage`. Triage re-checks each one against the
  code and closes it as completed with the commit, or rewrites what is
  left as a ready spec.
- No extra review steps.

## Queue

No queue script. Use `tools/factory-state.mjs`.

## Worktrees

`~/Dev/.factory/cargo`, reused. EasySubsKit is a path dependency
(`../easysubs`), so the worktree needs a sibling clone:

```sh
[ -d ~/Dev/.factory/easysubs ] || git clone -q https://github.com/michellzappa/easysubs ~/Dev/.factory/easysubs
git -C ~/Dev/.factory/easysubs pull -q --ff-only
```

The shared checkout at `~/Dev/House/cargo` often holds mz's uncommitted
work. Never edit it. `Cargo.xcodeproj` is not in git: `xcodegen generate`
makes it.

## Gate

| Change | Local gate | CI on the PR |
| --- | --- | --- |
| Any | `node Vendor/factory/features.mjs --check` | Yes |
| `Packages/CargoRemoteKit/` | `swift test --package-path Packages/CargoRemoteKit`, **only on mz-mini** | Yes |
| Mac, iPhone, Apple TV, CLI code | None | Debug build, `xcodebuild test`, Release build, iOS and tvOS simulator builds |

- **Agents never build Swift on the laptop.** No `xcodebuild`, no
  `swift build`, no `swift test` there. The package gate runs only when the
  run runs on mz-mini. On another machine CI is the gate.
- CI (`.github/workflows/build.yml`) runs on the single self-hosted runner
  `mz-mini`. CI runs on Cargo PRs and on `main` wait in one queue with the
  other repos that use that runner. A long wait is the queue, not a failure.
- A new PR push cancels the older PR run (`concurrency`). Push once per fix.
- Release can fail where Debug passes (`-O`, strict concurrency). CI runs
  both. A red Release step is a real failure.

Gates standard ([gates](../standards/gates.md)): migrated. `scripts/verify`
is the one gate (`AGENTS.md` "Gate"). A build step runs
`scripts/verify --only checks` in the worktree before the commit: version
keys, changelog format and coverage, feature map, copy lint, docs freshness
and gitleaks. CI runs the build half.

## Ship path

PR, merged by the agent when green.

- Branch `factory/<N>-<slug>`. Merge method: squash.
- The repo has no required checks, no branch protection and auto-merge off.
  `gh pr merge --auto` would merge at once, before CI. Wait for green
  (RUN.md step 7), then merge. Never `--auto`.
- PR body: the surfaces from `PLAN.md` the change touches, and the
  `features.json` rows it changed (or `Parity: none`).
- Risk (mz, 2026-12-14): `michellzappa/cargo` is in `mediumMerge`. Nothing
  deploys from `main`, so a `medium` PR merges on green CI and a passing
  independent review. `high` PRs still wait for mz.

## Deploy and release

**The run never releases.** mz runs `scripts/cut-release.sh`, which starts
`release.yml` (Developer ID, notarize, GitHub Release). The Apple and Sparkle
secrets are set (2026-12-08). The run never tags, never changes `VERSION`
and never edits `CHANGELOG.md`.

Nothing deploys from `main`. The Mac install on mz-mini is
`./scripts/build-app.sh`, which quits and relaunches Cargo. The run installs
only when the issue asks for it, and only after `cargoctl players` shows no
active player. Then it relaunches Cargo and checks `cargoctl status`.
iPhone (`./scripts/install-ios.sh`) and Apple TV installs need the physical
devices: they are mz's.

## Versioning

Migrated ([the versioning standard](../standards/versioning.md)). `VERSION`
holds the version, and only `scripts/cut-release.sh` changes it. The build
number is the commit count (`Vendor/factory/version.mjs`). The run never
changes `VERSION`.

## Store

No store. The Mac app ships as a Developer ID zip on GitHub Releases. The
iPhone and Apple TV apps install by hand from Xcode. No TestFlight.

## Site

No site. Client tier: a page on michellzappa.com/apps when mz asks for one.

## Changelog

Adopted ([changelog.md](../standards/changelog.md)). One file per visible
change in `changelog/updates/`, in the same PR. The release cut writes
`CHANGELOG.md`: the run never edits it. A change nobody sees has
`Changelog: none` in the PR body.

## Feedback

Not migrated ([the feedback standard](../standards/feedback.md)). No
support door. Client tier: through HouseKit when it lands there.

## Telemetry

None. Cargo sends no telemetry. The diagnostics (`cargoctl streams`, the
resident log) stay on mz's Mac.

## Operations

No hosted service. The resident runs on mz-mini and serves the remote API
over Tailscale. Health: `cargoctl status` and `cargoctl logs` on the mini.

## Privacy

[The privacy standard](../standards/privacy.md). No accounts and no
telemetry. The Put.io token and the OpenSubtitles password live in the
Keychain, never in `state.json` or logs (`AGENTS.md`). Not migrated: no
`PrivacyInfo.xcprivacy`, no register.

## House documents

No workspace of its own and no house documents.

## Questions

Workspace `hq` (hq.starlings.work). Cargo has no workspace of its own.

## Report

Starlings HQ, as for questions. Fallback: the standard's fallback file (§13).

## Budget

Default (6 issues or 3 hours). One track: one CI runner serves every PR.

## Model floor

- App code (Mac, iPhone, Apple TV): `model:standard`, or `model:small` for a small change (standard §3). Only CI
  builds it.
- `model:deep`: pairing, tokens and the remote API auth (`/v1/commands`,
  `TheaterPathPolicy`), the wire types in CargoRemoteKit and their mapping
  (every surface reads them), Keychain code, and automatic deletion
  (Put.io trash, library clean-up).
- `model:small` also for docs, `features.json` rows and CargoRemoteKit
  tests.

## Intake

Follow [the intake standard](../standards/intake.md). The sources are the `intake` field above. The shared Apple Notes note `Cargo Bugs` is the household's bug inbox: mz and mz's partner add text and screenshots. Until factory#121 gives it a reader, an agent on mz-mini files it by hand with the `notes` rules of intake §5. Issues also come from mz and from agents in Cargo sessions.

## Never

- **Hand tests and devices.** Never install on, launch or drive the
  iPhone or Apple TV. mz tests on the physical devices.
- **Relaunch during playback.** Never run `scripts/build-app.sh` on mz-mini,
  or quit Cargo, while `cargoctl players` shows a player.
- **Secrets.** Never read `state.json` by hand or print the Put.io token or
  OpenSubtitles password. Use `cargoctl`.
- **Put.io trash.** Never empty it or turn on automatic remote deletion. It
  cannot be undone.
- A hand edit of `Cargo.xcodeproj` or `FEATURES.md`. Edit `project.yml` and
  `features.json`.
- An edit of `Vendor/factory/`. Change the tool in this repo and sync.
- `path: ../housekit` in `project.yml`. HouseKit stays pinned by tag.
- A Theater link from a file path on a paired client (`AGENTS.md` traps).
