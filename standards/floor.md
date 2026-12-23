# The floor: the house standard

Status: standard, 2026-12-17. Source: mz, 2026-12-17: every factory app has a
floor of best practices for all things that repeat, so that no app keeps its
own version of them.

The floor is what every factory app meets today. The other standards describe
the end state. The floor is the part of the end state that a machine checks.

Write rules for agents in ASD-STE100 technical English.

---

## 1. Three parts

A thing that repeats from app to app is in the floor when it has all three:

| Part | Meaning |
|---|---|
| **Rule** | A standard in `standards/` says what every app does. |
| **One copy** | The code lives once, here or in HouseKit ([shared code](../docs/shared-code.md)). An app keeps only its settings. A thing that is not code (a `SECURITY.md`) needs no copy. |
| **Check** | `tools/floor.mjs` fails for an app that does not do it. |

A rule alone does not stop a bespoke copy. Two apps wrote their own version
script while the versioning standard named a shared one.

## 2. What the floor holds

`apps` are repos with an iOS or Android app. Light repos get only the rows of
the standards in their `apply` list (factory §15).

| Check | A repo meets it when | Applies to | Rule |
|---|---|---|---|
| `agents` | `AGENTS.md` exists and `CLAUDE.md` imports it | every repo | factory §15 |
| `gate` | `scripts/verify` or a `verify` script exists. A light repo: CI runs on pull requests | every repo | [gates](gates.md) §1, §8 |
| `security-file` | `SECURITY.md` exists | target repos | [gates](gates.md) §4 |
| `changelog` | the vendored tool and `changelog/config.json` | apps, light repos | [changelog](changelog.md) |
| `versioning` | `VERSION` and the vendored version tool | apps, light repos | [versioning](versioning.md) |
| `release-cut` | `scripts/cut-release.sh` | apps | [versioning](versioning.md) §5 |
| `feature-map` | `features.json` and the vendored tool | apps | [feature-map](feature-map.md) |
| `haptics` | the vendored tool | Android apps | [haptics](haptics.md) |
| `shared-tools` | each vendored tool equals `tools/` here | repos that vendor | [shared code](../docs/shared-code.md) |
| `studio-page` | `lib/apps.ts` of `michellzappa/blog` names the repo | apps that ship | [house](house.md) §10 |
| `android-release` | a workflow calls the factory Play workflow | Android apps | [release](release.md) |

## 3. Not in the floor yet

Each of these repeats, and each app does it in its own way. It joins the floor
when it has the three parts. The issue holds the work.

| Thing | Missing |
|---|---|
| Release cut script | one copy: each app wrote its own `cut-release.sh` ([#230](https://github.com/michellzappa/factory/issues/230)) |
| TestFlight, App Store and Mac download | rule, one copy, check ([#231](https://github.com/michellzappa/factory/issues/231)) |
| Release secrets setup | rule, one copy, check ([#57](https://github.com/michellzappa/factory/issues/57), [#77](https://github.com/michellzappa/factory/issues/77)) |
| Deploy check | adoption ([#138](https://github.com/michellzappa/factory/issues/138), [#139](https://github.com/michellzappa/factory/issues/139)) |
| Branch rulesets and release environments | rule, check ([#48](https://github.com/michellzappa/factory/issues/48)) |
| Database migrations | rule, one copy ([#56](https://github.com/michellzappa/factory/issues/56), [#76](https://github.com/michellzappa/factory/issues/76)) |
| Uptime check | one copy ([#75](https://github.com/michellzappa/factory/issues/75)) |
| First run | check ([first-run](first-run.md)): a person looks at it |
| Language parity | one copy of the generators and the check ([languages](languages.md)) |
| Rating prompts | one copy in HouseKitCore, check in `floor.mjs` after Septena lands ([ratings](ratings.md)) |

## 4. Exceptions

A difference is allowed only when [`ops/floor.json`](../ops/floor.json) lists
it with its reason. An unlisted difference is a gap. Only mz adds an
exception that changes what people get (a store, a platform).

## 5. How it moves forward

- Triage runs the check for its target first (factory §6). Each gap without
  an issue gets one.
- A new standard that covers a thing that repeats is not done until
  `tools/floor.mjs` checks it.
- When an agent writes something in an app repo that a second app needs, it
  writes it here instead, and adds the check.
- A new app is in the floor as soon as `targets/` or `ops/light.json` names
  it.

## 6. Checklist for a new app

- Add the target playbook or the light repo entry.
- Add the app to `lib/apps.ts` of `michellzappa/blog` ([house](house.md) §10).
- Run `node tools/floor.mjs --repo <owner/name>`.
- File one "Adopt the factory <name> standard" issue for each gap.
