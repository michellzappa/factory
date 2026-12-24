# Target: WERK

Follow [../standards/factory.md](../standards/factory.md). This file holds
only the slots and what is different for WERK.

**Status: ready to run by hand.** Not in `ops/schedule.json`: mz decides
when a scheduled run starts. Labels, milestones and `docs/MILESTONES.md`
exist (2026-12-21).

## Trigger words

"werk", "werk factory", or the working directory is under `~/Dev/werk`.

## Repos

| Repo | Role | Checkout | Public |
| --- | --- | --- | --- |
| `michellzappa/werk` | Tracker and code: Swift core, iOS app, Android app, web site | `~/Dev/werk` | No |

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
    "code": "small",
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

iOS, web mirror and Android. The Kotlin core (`android/core`) passes every
`spec/golden` file; the Compose app (`android/app`, package
`com.centaurlabs.werk`) has the same screens. Nobody has looked at it on a
phone yet. Logic goes in the
core and `spec/` so every port reuses it. An iOS feature PR states what
Android must mirror. Gradle runs only on the mini through `remote-build`
(`JAVA_HOME=~/opt/jdk-21/Contents/Home`); never on the laptop. CI is
billing-blocked (2026-12-21): local and mini gates are the gate.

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
| `ios/` | `./scripts/ui-test.sh` on the mini, and look at the captures (mz asked for this in WERK) | iOS build (hosted macOS) |
| Theme colours | `node scripts/check-contrast.mjs` | Yes |

## Ship path

PR, merged by the agent when green. Squash. Branch `factory/<N>-<slug>`.
`main` has no protection: wait for CI, then merge. Never `--auto`.

## Deploy and release

The site deploys by hand from `web/` (no CI token yet). The run may
deploy it after a merge that touches `web/`, then check the live URL. The
run never archives, signs or uploads an iOS build.

## Versioning

`VERSION` at the root, odometer format. The run never changes it.

## Store

Not in production yet. The Apple Bundle ID (`com.centaur-labs.werk`,
`G8AK8U9UT7`) and the Google Play Console app record (`com.centaurlabs.werk`,
App ID `4972267342178452481`) exist. The App Store Connect app record waits
on mz's Apple ID 2FA login (`asc web auth login`). The run never touches
store metadata until the records are active.

When the records exist, WERK adopts the [store standard](../standards/store.md):
- Listing file `store/listing.md` with `## Platform: iOS (com.centaur-labs.werk)`
  and `## Platform: Android (com.centaurlabs.werk)`, locales nl-NL, de-DE,
  en-US. The Android package has no hyphen; the ids differ on purpose.
- Play upload tool: port `bipe-chat/bipe-app` `tools/play.mjs` (Play Developer
  API v3: `check`, `listing`, `datasafety`, `promote`; Node built-ins only),
  reading `store/listing.md`. Auth: `PLAY_SERVICE_ACCOUNT_PATH` locally, never
  committed or printed.
- Play graphics from the same panels as the App Store (Septena
  `gen-playstore-assets.swift` pattern): phone 1080 x 1920 (store standard), feature graphic
  1024 x 500.
- One-time product id `com.centaurlabs.werk.complete` on Play, matching the
  iOS non-consumable `com.centaur-labs.werk.complete`.
- mz's hands: the Play developer account (or the existing Centaur Labs one),
  the app record, the signing key upload, the Data safety form as printed by
  the tool, and every production promotion.

## Site

`web/` at https://getwerk.app, Worker `werk-probe`: the calculators and a page
per language and market ([languages](../standards/languages.md)). Listed on
centaur-labs.io ([house](../standards/house.md) §10). No visitor counts yet
(werk#127).

## Changelog

House standard. `changelog/config.json`, tool vendored in `vendor/factory/`.

## Feedback

To [../standards/feedback.md](../standards/feedback.md), through the shared
[support service](../services/support/README.md). Support in Settings, `/support`
on the site and "Suggest a better word" on every trade word all land in HQ under
Support, labelled `WERK`. The site's Worker passes the calls on
(`/api/support/*`). mz answers there; the reply shows in the same thread in the app.
Doc: `docs/SUPPORT.md` in the app repo. A run may draft an answer. It never sends one.

Not there yet: `Get help` on error notices (WERK has no server errors), screenshots
and diagnostics.

## Telemetry

Apps: weekly usage counts on our own Worker and D1 (`werk-usage`), to
[../standards/telemetry.md](../standards/telemetry.md) §5. Data sheet: `docs/analytics.md`
in the app repo. Read: `node scripts/usage-report.mjs`.

Not there yet: visitor counts on the site (§4, werk#127), crash diagnostics
(§6, werk#128), and the first-run line that says what the batch holds (§5): mz
chose on by default, with the switch in Settings.

## Operations

Cloudflare account Centaur-Labs: Worker `werk-probe`, KV `werk-signups`, D1 `werk-usage`, and the shared Worker and D1 `factory-support`.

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
