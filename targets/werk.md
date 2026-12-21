# Target: WERK

Follow [../standards/factory.md](../standards/factory.md). This file holds
only the slots and what is different for WERK.

**Status: ready to run by hand.** Not in `ops/schedule.json`: mz adds a
scheduled run when he wants one. Labels, milestones and `docs/MILESTONES.md`
exist (2026-12-21).

## Trigger words

"werk", "werk factory", or the working directory is under `~/Dev/werk`.

## Repos

| Repo | Role | Checkout | Public |
| --- | --- | --- | --- |
| `michellzappa/werk` | Tracker and code: Swift core, iOS app, web probe, later Android | `~/Dev/werk` | No |

The block below is the machine-readable part of this section. `tools/factory-state.mjs` reads it.

```json factory-target
{
  "public": false,
  "tracker": "michellzappa/werk",
  "issueRepos": [
    "michellzappa/werk"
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
    "michellzappa/werk": "~/Dev/.factory/werk"
  },
  "gates": [
    {
      "match": "^(core|spec)/",
      "gate": "swift test"
    },
    {
      "match": "^(web|spec)/",
      "gate": "node --test web/test/golden.test.mjs"
    },
    {
      "match": "^ios/WERK/Theme\\.swift$",
      "gate": "node scripts/check-contrast.mjs"
    }
  ],
  "workspace": "hq",
  "report": {
    "channel": "workspace",
    "fallback": "~/Dev/factory-reports/<target>-<YYYY-MM-DD>.md"
  },
  "riskPaths": [
    {
      "match": "^core/Sources/WERKCore/Norms\\.swift$",
      "why": "norm values carry liability"
    },
    {
      "match": "^spec/golden/",
      "why": "the maths specification"
    },
    {
      "match": "^ios/WERK/Store\\.swift$",
      "why": "purchase and unlock"
    }
  ],
  "deployCheck": null,
  "modelFloor": {
    "code": "standard",
    "docs": "small"
  },
  "budget": {
    "issues": 6,
    "hours": 3,
    "tracks": 1,
    "tokens": 40000000
  },
  "intake": []
}
```

Read before work: `AGENTS.md` (product principles and rules), `docs/brief.md`,
`docs/norms.md` for any norm value, `docs/android.md` for anything Android.

## Platforms

iOS now, web probe, Android at M3. Logic goes in the core and `spec/` so
every port reuses it. An iOS feature PR states what Android must mirror.

## Labels

Standard labels, plus `android` and `priority:p1..p3`. Security label: `security`.

## Milestones

`docs/MILESTONES.md`. Active: M1 Calculator UX. M3 is gated on probe demand.

## Queue

No queue script. Use the standard `gh issue list`.

## Worktrees

`~/Dev/.factory/werk`, reused. Run `./scripts/gen-project.sh` after each switch.

## Gate

| Change | Local gate | CI |
| --- | --- | --- |
| `core/`, `spec/` | `swift test` | Core tests (Linux) |
| `web/`, `spec/` | `node --test web/test/golden.test.mjs` | Web core tests |
| `ios/` | None (no local xcodebuild) | iOS build (hosted macOS) |
| Theme colours | `node scripts/check-contrast.mjs` | Yes |

## Ship path

PR, merged by the agent when green. Squash. Branch `factory/<N>-<slug>`.
`main` has no protection: wait for CI, then merge. Never `--auto`.

## Deploy and release

The web probe deploys by hand from `web/` (no CI token yet). The run may
deploy it after a merge that touches `web/`, then check the live URL. The
run never archives, signs or uploads an iOS build.

## Versioning

`VERSION` at the root, odometer format. The run never changes it.

## Store

Not in a store yet. No App Store Connect record until the name is cleared (brief §1). The run never touches store metadata.

## Site

Web probe in `web/` at https://werk-probe.mz-508.workers.dev. Not the house site standard yet: no twins, no agent index until the domain exists.

## Changelog

House standard. `changelog/config.json`, tool vendored in `vendor/factory/`.

## Feedback

None yet. Tradesperson feedback arrives through mz.

## Telemetry

None yet. TelemetryDeck needs an app id (mz).

## Operations

Cloudflare account Centaur-Labs: Worker `werk-probe`, KV `werk-signups`.

## Privacy

Signup emails live only in KV. Never read, export or log them in a run.

## House documents

None.

## Questions

Queue them as `needs-decision` issues with one comment.

## Report

Standard report, fallback file in `~/Dev/factory-reports/`.

## Budget

As in the block above.

## Model floor

As in the block above.

## Intake

None. mz files issues directly.

## Never

Never change a norm value or a golden expected value without a cited source. Never set `UNLOCK_ALL` outside `scripts/device-build.sh`. Never buy a domain or create store records.
