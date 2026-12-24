# Target: Headroom

Follow [../standards/factory.md](../standards/factory.md). This file holds
only the slots and what is different for Headroom.

**Status: ready to run.** Labels, milestones, `docs/MILESTONES.md` and
`changelog/updates/` exist (2026-12-01). Scheduled run on the mini at
21:00 ([ops/schedule.json](../ops/schedule.json), standard §13, question 4).

## Trigger words

"headroom", or the working directory is under `~/Dev/Headroom`.

## Repos

| Repo | Role | Checkout | Public |
| --- | --- | --- | --- |
| `michellzappa/headroom` | Tracker and code: Python host, Mac menu bar app, iPhone app, watch app, widgets, ESP32 firmware | `~/Dev/Headroom` | **Yes** |

The block below is the machine-readable part of this section. `tools/factory-state.mjs` reads it.

```json factory-target
{
  "public": true,
  "tracker": "michellzappa/headroom",
  "issueRepos": [
    "michellzappa/headroom"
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
    "michellzappa/headroom": "~/Dev/.factory/headroom"
  },
  "gates": [
    {
      "match": "^host/",
      "gate": "cd host && T=$(mktemp -d) && HOME=\"$T\" python3 -m unittest discover -p \"test_*.py\""
    },
    {
      "match": ".",
      "gate": "./scripts/check-glossary-copy.sh"
    }
  ],
  "workspace": "hq",
  "report": {
    "channel": "workspace",
    "fallback": "~/Dev/factory-reports/<target>-<YYYY-MM-DD>.md"
  },
  "riskPaths": [
    {
      "match": "^host/(headroom_server|auth|keychain|oauth_usage|share_profile|machine_identity)\\.py$",
      "why": "host routes and auth"
    },
    {
      "match": "^(docs/trust\\.md|SECURITY\\.md)$",
      "why": "the trust and security documents"
    },
    {
      "match": "^host/test_contract\\.py$|usage[-_]?(contract|shape|schema)",
      "why": "the /usage shape that every surface reads"
    },
    {
      "match": "^firmware/",
      "why": "ESP32 firmware (pins are a wiring decision)"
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
      "project": "zprzeh",
      "by": "intake",
      "why": "Septena project Headroom in the Apps area. Its GitHub repo is the tracker."
    },
    {
      "source": "file",
      "repo": "michellzappa/headroom",
      "path": "docs/backlog.md",
      "by": "run"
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

Read before work: `AGENTS.md`, `CONTRIBUTING.md`, and the document that
governs the thing the issue changes:

| Change | Read first |
| --- | --- |
| `/usage` shape | `docs/contract.md` |
| A host route | `docs/trust.md`, `SECURITY.md` |
| What to build, a new Setting | `docs/product.md` |
| A meter or a provider cost field | `docs/metering.md` |
| The host or its lifecycle | `docs/host-merge.md` |
| Rings, pace | `docs/rings.md` |
| Attention scoring | `docs/attention.md` |
| Multi-Mac sync | `docs/multi-mac.md` |
| Copy | `docs/glossary.md`, `Shared/HeadroomCopy.swift` |

## Platforms

Mac, iPhone, watch, widgets (iOS and macOS), ESP32 board. They all read
`/usage`. A change to the shape, to ring semantics or to a mirrored constant
changes every surface (`docs/contract.md`, `docs/rings.md`).

## Labels

Standard labels. Security label: `security`.

## Milestones

- Document: `docs/MILESTONES.md`. Active: Host merge Phase 1. Then `Later`.
- `docs/backlog.md` is a plan, not a list of issues. Triage turns its items
  into issues when they belong to the active milestone.
- The split of `headroom_server.py` is dropped (mz, 2026-12-01): the host
  merge replaces that code. Close issues for it as not planned.
- No extra review steps.

## Queue

No queue script. Use the standard `gh issue list`.

## Worktrees

`~/Dev/.factory/headroom`, reused. It sits outside the repo because
`.gitignore` does not cover `.claude/worktrees/`. The shared checkout at
`~/Dev/Headroom` often holds other agents' edits and can be behind
`origin/main`. Run `./scripts/gen-project.sh` after each switch: a new file
under `Shared/` is not in a stale project.

## Gate

| Change | Local gate (cheap, on the laptop) | CI on the PR |
| --- | --- | --- |
| `host/` | `cd host && T=$(mktemp -d) && HOME="$T" python3 -m unittest discover -p "test_*.py"` | Host suite on Python 3.9 and 3.12 |
| Copy, any surface | `./scripts/check-glossary-copy.sh` | Yes |
| `/usage` | The fixture check in `AGENTS.md` (`docs/demo_usage.json`) | Contract tests |
| Mac app, widgets | None | macOS test job |
| Firmware | None | ESP32-S3 build |
| iPhone, watch | **None.** The build needs `Xcode-beta`; the mini has Xcode 26.3. | **None** |

- Isolated `HOME` is required: the host suite reads `~/.headroom/`.
- Host code must run on Python 3.9 (the LaunchAgent uses Xcode's Python).
  Tests that pass on 3.14 prove nothing.
- An iPhone or watch change ships with CI green and no build. Say so in the
  PR and in the report under "Test by hand".

Gates standard ([gates](../standards/gates.md)): not yet migrated. No `scripts/verify`; the pre-push hook runs only the changelog gates. `ci.yml` cancels runs on `main` and runs the Mac job on hosted `macos-latest`. No gitleaks, no docs freshness.

## Ship path

PR, merged by the agent when green.

- Branch `factory/<N>-<slug>`. Merge method: squash *(default; the repo
  allows merge, squash and rebase)*.
- Auto-merge is off on the repo and `main` has no protection. Wait for CI,
  then merge. Never `--auto`.
- PR body: which surfaces the gates covered, as `CONTRIBUTING.md` asks.
- Commit subject: `type(scope): summary`, as in `git log`.
- `AGENTS.md` says "work on `main`, no branches, no pull requests". That rule
  is for interactive sessions. The factory uses PRs (standard Decision 8).
  Interactive sessions keep pushing to `main`; the CI changelog job and the
  pre-push hook gate those pushes.

## Deploy and release

**The run never releases.** A push that changes `host/VERSION` is a release
(tag, notarize, GitHub Release, TestFlight). The run never bumps
`host/VERSION`, never tags, never touches `docs/latest.json` or
`docs/CNAME`. mz runs the bump-and-ship pass.

## Versioning

Allowed difference from [the versioning standard](../standards/versioning.md):
the version file is `host/VERSION`, because the host reads it at run time.
Not migrated yet: the bump takes a hand-typed version, the cut does not check
green, and a push of `host/VERSION` to `main` releases (the adoption issue).

## Store

Follows [../standards/store.md](../standards/store.md), with these
differences:

- Stores: iOS App Store and TestFlight; the Mac app ships on the direct
  download page (GitHub Releases, Sparkle). No Play.
- Not yet migrated: `docs/appstore.md` is copy to paste, not a listing file
  in the standard format; no upload tool, no check; panels come from
  `scripts/frame_appstore_screenshots.py` at the old 1290 x 2796 size; no
  TestFlight age watch. See the adoption issue.

## Site

No site yet ([the site standard](../standards/site.md)). `docs/` on GitHub Pages is the update feed and the share profile page, not a site. Waits on mz's decision (michellzappa/headroom#46).

## Changelog

`changelog/updates/`, `version: stamped`. Never stamp: `scripts/bump-version.sh` does that, and the run never bumps.

## Feedback

[The feedback standard](../standards/feedback.md). Not migrated: no support
door in any client; the store support URL is the GitHub issues page. Headroom has no site and no account
backend: the support door posts to the telemetry Worker, which forwards to
Starlings HQ. See the adoption issue.

## Telemetry

[The telemetry standard](../standards/telemetry.md). The Mac weekly batch is
the reference for §5 and stays on by default. The prune cron runs and public groups under 10 show as `<10` (headroom#55).
Not migrated: allowlists kept by hand in `worker.js`. See the adoption issue.

## Operations

[The operations standard](../standards/operations.md). One service: the
telemetry Worker. Its D1 holds only telemetry, so the inventory may mark it
"not recoverable" and skip the backup. Not migrated: manual `wrangler
deploy`; no `/health`; no uptime row. See the adoption issue.

## Privacy

[The privacy standard](../standards/privacy.md). No accounts: no deletion or export. Not migrated: the policy is a GitHub blob URL with no controller; no `PrivacyInfo.xcprivacy`; no register (zero items is fine, but the file and the page must say so). See the adoption issue.

## House documents

[The house standard](../standards/house.md). No workspace. Not migrated: positioning lives in `docs/product.md` only; no competitors, social or research documents. See the adoption issue.

## Questions

Workspace `hq` (hq.starlings.work). Headroom has no workspace of its own.

## Report

Starlings HQ, as for questions. Fallback: the standard's fallback file (§13).

## Budget

Default (6 issues or 3 hours). One track.

## Model floor

- App code (Mac, iPhone, watch, widgets): `model:standard`, or `model:small` for a small change (standard §3). The
  iPhone and watch have no gate.
- `model:deep`: host routes and auth (`docs/trust.md`, `SECURITY.md`), the
  `/usage` shape (every surface reads it), and ESP32 firmware (pins are a
  wiring decision; global hardware rule).
- `model:small` also for docs, glossary copy and host tests.

## Intake

Follow [the intake standard](../standards/intake.md). The sources are the `intake` field above. `docs/backlog.md`: only an item for the active milestone becomes an issue. The rest stays in the file.

## Never

- **The board.** Never flash, reset or open `/dev/cu.usbmodem*`. One ESP32,
  one owner, hard to recover. Firmware changes ship on CI's build only, and
  mz flashes.
- **The host LaunchAgent** (`com.centaur-labs.headroom`). Never repoint,
  boot out or kill it. Run your own host on a spare port:
  `HEADROOM_USB_PORT=/dev/null python3 host/headroom_server.py --port 8738`,
  and stop it after.
- **`~/.headroom/`.** Never delete or edit it, the OAuth copies above all.
- A dependency in `host/`. It is stdlib-only.
- A key removed, renamed or narrowed in `/usage`. Changes are additive only.
- A hand edit of `macos/Headroom.xcodeproj`, `firmware/src/boot_max.h` or
  `docs/latest.json`.
- An Attention Settings pane, or a new Setting that `docs/product.md` keeps
  hardcoded.
- `firmware/src/config.h` or any token in a commit.
