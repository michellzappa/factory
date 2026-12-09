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
| **team** | Envisioning team products (Core, Signals, Research, envisioning.com) | envisioning.com is a target since 2026-12-05 (`targets/envisioning.md`). The others are not: the Envisioning team runs them with `envisioning/factory`, which adopts these standards by link. |

## 2. Service apps (targets today)

<!-- adoption:start -->
Generated 2026-12-09 by `node tools/adoption.mjs --write`. A link is an open adoption issue: the gap. "done" means the adoption issue is closed. "—" means no adoption issue: the app follows the standard, or the standard does not apply.

| Standard | Starlings | Septena | Bipe | Headroom | Envisioning | Cargo | Toda Palavra | Dry |
|---|---|---|---|---|---|---|---|---|
| aeo | [#1473](https://github.com/envisioning/starlings/issues/1473) | [site#316](https://github.com/septena/site/issues/316) | [#1665](https://github.com/bipe-chat/bipe/issues/1665) | [#69](https://github.com/michellzappa/headroom/issues/69) | [#200](https://github.com/envisioning/envisioning.com/issues/200) | — | — | — |
| alerts | — | — | — | — | — | — | — | — |
| changelog | — | — | — | — | [#130](https://github.com/envisioning/envisioning.com/issues/130) | — | — | — |
| every-platform | [#1454](https://github.com/envisioning/starlings/issues/1454) | [#1290](https://github.com/septena/septena/issues/1290) | [#1655](https://github.com/bipe-chat/bipe/issues/1655) | [#68](https://github.com/michellzappa/headroom/issues/68) | — | done ([#219](https://github.com/michellzappa/cargo/issues/219)) | — | — |
| factory | — | — | — | — | — | — | — | — |
| feature-map | [#1453](https://github.com/envisioning/starlings/issues/1453) | done ([#1289](https://github.com/septena/septena/issues/1289)) | [#1654](https://github.com/bipe-chat/bipe/issues/1654) | [#67](https://github.com/michellzappa/headroom/issues/67) | — | — | — | — |
| feedback | [#1436](https://github.com/envisioning/starlings/issues/1436) | [#1190](https://github.com/septena/septena/issues/1190) | [#1632](https://github.com/bipe-chat/bipe/issues/1632) | [#49](https://github.com/michellzappa/headroom/issues/49) | — | — | [#116](https://github.com/michellzappa/toda-palavra/issues/116) | — |
| gates | [#1435](https://github.com/envisioning/starlings/issues/1435) | [site#227](https://github.com/septena/site/issues/227) | [#1631](https://github.com/bipe-chat/bipe/issues/1631) | [#48](https://github.com/michellzappa/headroom/issues/48) | [#128](https://github.com/envisioning/envisioning.com/issues/128) | — | [#171](https://github.com/michellzappa/toda-palavra/issues/171) | — |
| haptics | [#1475](https://github.com/envisioning/starlings/issues/1475) | [#1446](https://github.com/septena/septena/issues/1446) | [#1666](https://github.com/bipe-chat/bipe/issues/1666) | [#70](https://github.com/michellzappa/headroom/issues/70) | — | done ([#443](https://github.com/michellzappa/cargo/issues/443)) | — | — |
| house | [#1442](https://github.com/envisioning/starlings/issues/1442) | [#1203](https://github.com/septena/septena/issues/1203) | [#1639](https://github.com/bipe-chat/bipe/issues/1639) | [#57](https://github.com/michellzappa/headroom/issues/57) | — | — | [#180](https://github.com/michellzappa/toda-palavra/issues/180) | — |
| intake | — | — | — | — | — | — | — | — |
| minis | — | — | — | — | — | — | — | — |
| operations | [#1439](https://github.com/envisioning/starlings/issues/1439) | [#1193](https://github.com/septena/septena/issues/1193) | [#1635](https://github.com/bipe-chat/bipe/issues/1635) | [#51](https://github.com/michellzappa/headroom/issues/51) | [#131](https://github.com/envisioning/envisioning.com/issues/131) | — | [#178](https://github.com/michellzappa/toda-palavra/issues/178) | — |
| privacy | [#1441](https://github.com/envisioning/starlings/issues/1441) | [#1201](https://github.com/septena/septena/issues/1201) | [#1638](https://github.com/bipe-chat/bipe/issues/1638) | [#56](https://github.com/michellzappa/headroom/issues/56) | — | — | [#179](https://github.com/michellzappa/toda-palavra/issues/179) | — |
| site | [#1433](https://github.com/envisioning/starlings/issues/1433) | [site#226](https://github.com/septena/site/issues/226) | [#1629](https://github.com/bipe-chat/bipe/issues/1629) | [#46](https://github.com/michellzappa/headroom/issues/46) | [#129](https://github.com/envisioning/envisioning.com/issues/129) | — | [#177](https://github.com/michellzappa/toda-palavra/issues/177) | — |
| stack | — | — | — | — | — | — | — | — |
| store | [#1434](https://github.com/envisioning/starlings/issues/1434) | [#1143](https://github.com/septena/septena/issues/1143) | [#1630](https://github.com/bipe-chat/bipe/issues/1630) | [#47](https://github.com/michellzappa/headroom/issues/47) | — | — | [#176](https://github.com/michellzappa/toda-palavra/issues/176) | — |
| telemetry | [#1437](https://github.com/envisioning/starlings/issues/1437) | [#1191](https://github.com/septena/septena/issues/1191) | [#1633](https://github.com/bipe-chat/bipe/issues/1633) | [#50](https://github.com/michellzappa/headroom/issues/50) | — | — | done ([#118](https://github.com/michellzappa/toda-palavra/issues/118)) | — |
| versioning | — | done ([#1142](https://github.com/septena/septena/issues/1142)) | [#1628](https://github.com/bipe-chat/bipe/issues/1628) | [#45](https://github.com/michellzappa/headroom/issues/45) | — | — | [#175](https://github.com/michellzappa/toda-palavra/issues/175) | — |
| **open gaps** | 13 | 12 | 13 | 13 | 5 | 1 | 8 | 0 |

Open security issues (each target's security label):

| App | Open | List |
|---|---|---|
| Starlings | 52 | [envisioning/starlings](https://github.com/envisioning/starlings/issues?q=is%3Aissue+is%3Aopen+label%3Aarea%3Asecurity) |
| Septena | 0 | [septena/septena](https://github.com/septena/septena/issues?q=is%3Aissue+is%3Aopen+label%3Asecurity), [septena/site](https://github.com/septena/site/issues?q=is%3Aissue+is%3Aopen+label%3Asecurity) |
| Bipe | 178 | [bipe-chat/bipe](https://github.com/bipe-chat/bipe/issues?q=is%3Aissue+is%3Aopen+label%3Asecurity) |
| Headroom | 0 | [michellzappa/headroom](https://github.com/michellzappa/headroom/issues?q=is%3Aissue+is%3Aopen+label%3Asecurity) |
| Envisioning | 0 | [envisioning/envisioning.com](https://github.com/envisioning/envisioning.com/issues?q=is%3Aissue+is%3Aopen+label%3Asecurity), [envisioning/vox-silici](https://github.com/envisioning/vox-silici/issues?q=is%3Aissue+is%3Aopen+label%3Asecurity) |
| Cargo | 0 | [michellzappa/cargo](https://github.com/michellzappa/cargo/issues?q=is%3Aissue+is%3Aopen+label%3Asecurity) |
| Toda Palavra | 0 | [michellzappa/toda-palavra](https://github.com/michellzappa/toda-palavra/issues?q=is%3Aissue+is%3Aopen+label%3Asecurity) |
| Dry | 0 | [michellzappa/dry](https://github.com/michellzappa/dry/issues?q=is%3Aissue+is%3Aopen+label%3Asecurity) |
<!-- adoption:end -->

Shared code adoption is tracked in [shared-code.md](shared-code.md) §5.

## 3. Other apps

| App | Tier | Repo | Next step |
|---|---|---|---|
| Murmur | service | michellzappa/murmur | Become a target when it has users who are not mz. |
| Sift | client | michellzappa/sift | Uses HouseKit. Adopt changelog and versioning when next touched. |
| Tessellate, Clip, Lift, Subs | client | michellzappa/* | Use HouseKit. Adopt changelog when next touched. |
| EST | client | michellzappa/games | Its feedback and telemetry copies move to HouseKit (#8). |
| Cartogram, Starpath, Athanor | client | michellzappa/* | Raise the platform floor to use HouseKit (Cartogram). |
| tinyarcana, tinytram, Lofi Air | object | michellzappa/* | Changelog when next touched. |
| Core, Signals, Research | team | envisioning/* | Not a target. |
| Cargo | client | michellzappa/cargo | A target since 2026-12-05 (`targets/cargo.md`), because it has a factory run. |

A client app becomes a target (a file in `targets/`) when it gets a backend
or a scheduled factory run. A new app of any tier starts from the standards
and the checklists at the end of each one.
