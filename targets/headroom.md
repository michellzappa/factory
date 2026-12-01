# Target: Headroom

Follow [../standards/factory.md](../standards/factory.md). This file holds
only the slots and what is different for Headroom.

**Status: not ready to run.** The tracker has no workflow labels, no
milestones, no milestones document and no `changelog/updates/`. [the migration](../docs/migration-2026-12.md)
lists what must exist first. Items marked *(gap)* need mz or a setup PR.

## Trigger words

"headroom", or the working directory is under `~/Dev/Headroom`.

## Repos

| Repo | Role | Checkout | Public |
| --- | --- | --- | --- |
| `michellzappa/headroom` | Tracker and code: Python host, Mac menu bar app, iPhone app, watch app, widgets, ESP32 firmware | `~/Dev/Headroom` | **Yes** |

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

Standard labels. None exist yet *(gap)*. Security label: `security` *(gap)*.

## Milestones

- Document: `docs/MILESTONES.md` *(gap: does not exist)*.
- `docs/backlog.md` is the plan today. It is not a list of issues.
- **The first milestone is a product call for mz.** `docs/backlog.md` says
  the host merge (`docs/host-merge.md`, Phase 1) and the split of
  `headroom_server.py` exclude each other. Until mz picks, triage puts host
  structure issues in `needs-decision`.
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
| iPhone, watch | **None.** The build needs `Xcode-beta` *(gap: open question)*. | **None** |

- Isolated `HOME` is required: the host suite reads `~/.headroom/`.
- Host code must run on Python 3.9 (the LaunchAgent uses Xcode's Python).
  Tests that pass on 3.14 prove nothing.
- An iPhone or watch change ships with CI green and no build. Say so in the
  PR and in the report under "Test by hand".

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
  [the migration](../docs/migration-2026-12.md) changes `AGENTS.md` to say so.

## Deploy and release

**The run never releases.** A push that changes `host/VERSION` is a release
(tag, notarize, GitHub Release, TestFlight). The run never bumps
`host/VERSION`, never tags, never touches `docs/latest.json` or
`docs/CNAME`. mz runs the bump-and-ship pass.

## Changelog

`changelog/updates/` *(gap: does not exist)*. Today `CHANGELOG.md` is
hand-written and the release gate reads its section. Do not start the
factory on Headroom before [the migration](../docs/migration-2026-12.md) item 3 lands.

## Questions

*(gap: open question)* Headroom has no Starlings workspace. Until mz
answers: Starlings HQ `ask_decision`.

## Report

*(gap: open question)* Until mz answers: the fallback file.

## Budget

Default (6 issues or 3 hours). One track.

## Intake

None. Turning `docs/backlog.md` items into issues is an open question for
mz. Until then, the run does not do it.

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
