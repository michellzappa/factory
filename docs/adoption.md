# Adoption: where each app stands

Status: 2026-12-03.

The standards describe the end state for every app the house builds. An app
is never "done" with the factory: a target playbook lists what it does
differently today, and each "Adopt the factory <name> standard" issue is the
gap. When the last adoption issue closes, the target file holds only real
product differences (a data promise, a host).

Not every standard fits every app. The tier says which ones apply.

## 1. Tiers

| Tier | What it is | Standards that apply |
|---|---|---|
| **service** | Apps with accounts, a backend and users who are not mz | All of them. |
| **client** | Apps with no backend of their own: Mac helpers, games, ambient apps | changelog, versioning, gates, store, factory run, alerts for CI. Feedback §2 and §3 through HouseKit, sent to the app's support page. Telemetry §5 only, if any. A page on michellzappa.com/apps instead of a site. |
| **object** | Firmware for a device | changelog, versioning, gates. Plus the hardware rules in mz's CLAUDE.md. |
| **team** | Envisioning team products (Core, Signals, Research, envisioning.com) | Not a target. The Envisioning team runs them with `envisioning/factory`. They may adopt a standard by choice. |

## 2. Service apps (targets today)

Open issue = not adopted yet. A dash = the standard does not apply.

| Standard | Starlings | Septena | Bipe | Headroom |
|---|---|---|---|---|
| changelog | done | done | bipe-app done; other repos see migration | done |
| factory run | done | done | done | done |
| versioning | done | [#1142](https://github.com/septena/septena/issues/1142) | [#1628](https://github.com/bipe-chat/bipe/issues/1628) | [#45](https://github.com/michellzappa/headroom/issues/45) |
| gates | [#1435](https://github.com/envisioning/starlings/issues/1435) | [#1144](https://github.com/septena/septena/issues/1144), [site#227](https://github.com/septena/site/issues/227) | [#1631](https://github.com/bipe-chat/bipe/issues/1631) | [#48](https://github.com/michellzappa/headroom/issues/48) |
| store | [#1434](https://github.com/envisioning/starlings/issues/1434) | [#1143](https://github.com/septena/septena/issues/1143) | [#1630](https://github.com/bipe-chat/bipe/issues/1630) | [#47](https://github.com/michellzappa/headroom/issues/47) |
| site | [#1433](https://github.com/envisioning/starlings/issues/1433) | [site#226](https://github.com/septena/site/issues/226) | [#1629](https://github.com/bipe-chat/bipe/issues/1629) | [#46](https://github.com/michellzappa/headroom/issues/46) |
| feedback | [#1436](https://github.com/envisioning/starlings/issues/1436) | [#1190](https://github.com/septena/septena/issues/1190) | [#1632](https://github.com/bipe-chat/bipe/issues/1632) | [#49](https://github.com/michellzappa/headroom/issues/49) |
| telemetry | [#1437](https://github.com/envisioning/starlings/issues/1437) | [#1191](https://github.com/septena/septena/issues/1191) | [#1633](https://github.com/bipe-chat/bipe/issues/1633) | [#50](https://github.com/michellzappa/headroom/issues/50) |
| operations | [#1439](https://github.com/envisioning/starlings/issues/1439) | [#1193](https://github.com/septena/septena/issues/1193) | [#1635](https://github.com/bipe-chat/bipe/issues/1635) | [#51](https://github.com/michellzappa/headroom/issues/51) |
| shared code | [#1438](https://github.com/envisioning/starlings/issues/1438) | [#1192](https://github.com/septena/septena/issues/1192) | [#1634](https://github.com/bipe-chat/bipe/issues/1634) | HouseKit [#8](https://github.com/michellzappa/housekit/issues/8) |
| minis | in use; shared tools: factory#5 | in use | in use | — |
| alerts | done | no digest yet (operations) | partial (operations) | — |

Security and privacy holes found in the 2026-12-03 audits, each its own
issue with the target's security label:

| App | Issue |
|---|---|
| Starlings | [#1440](https://github.com/envisioning/starlings/issues/1440) call bug report writes sender text into GitHub issues |
| Septena | [#1196](https://github.com/septena/septena/issues/1196) retired endpoints still deployed; [#1197](https://github.com/septena/septena/issues/1197) no backup of Durable Objects, KV and R2 |
| Bipe | [#1636](https://github.com/bipe-chat/bipe/issues/1636) privacy page says no usage statistics; [#1637](https://github.com/bipe-chat/bipe/issues/1637) backup keys have one holder (mz) |
| Headroom | [#52](https://github.com/michellzappa/headroom/issues/52) prune never runs; [#53](https://github.com/michellzappa/headroom/issues/53) public groups of 1; [#54](https://github.com/michellzappa/headroom/issues/54) personal address in SECURITY.md |

## 3. Other apps

| App | Tier | Repo | Next step |
|---|---|---|---|
| Murmur | service | michellzappa/murmur | Become a target when it has users who are not mz. |
| Toda Palavra | service | michellzappa/toda-palavra | Become a target before its first public release. |
| Sift | client | michellzappa/sift | Uses HouseKit. Adopt changelog and versioning when next touched. |
| Tessellate, Clip, Cargo, Lift, Subs | client | michellzappa/* | Use HouseKit. Adopt changelog when next touched. |
| EST | client | michellzappa/games | Its feedback and telemetry copies move to HouseKit (#8). |
| Cartogram, Starpath, Athanor | client | michellzappa/* | Raise the platform floor to use HouseKit (Cartogram). |
| tinyarcana, tinytram, Lofi Air | object | michellzappa/* | Changelog when next touched. |
| Core, Signals, Research, envisioning.com | team | envisioning/* | Not a target. |

A client app becomes a target (a file in `targets/`) when it gets a backend
or a scheduled factory run. A new app of any tier starts from the standards
and the checklists at the end of each one.
