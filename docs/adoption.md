# Adoption: where each app stands

Status: 2026-12-23.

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
| **light** | Repos that are not targets: no scheduled run (`ops/light.json`, [factory §15](../standards/factory.md#15-light-repos)) | agents (an `AGENTS.md` pointer to the factory), changelog, versioning, gates, and privacy when the repo ships to people who are not mz. A content site or a library skips changelog and versioning. |
| **team** | Envisioning team products (Core, Signals, Research, envisioning.com) | `envisioning` is a target since 2026-12-05 (`targets/envisioning.md`, covering `envisioning.com`, `vox-silici`, `hindsight` grading, plus `core` and `foresight-skill` as code repos). The remaining Envisioning repos are mapped in `envisioning/factory` (which adopts these standards by link and defines per-owner lanes) and do not run a scheduled factory yet. |

## 2. Service apps (targets today)

<!-- adoption:start -->
Generated 2026-12-23 by `node tools/adoption.mjs --write`. A link is an open adoption issue: the gap. "done" means the adoption issue is closed. "—" means no adoption issue: the app follows the standard, or the standard does not apply.

| Standard | Starlings | Septena | Bipe | Headroom | Envisioning | Cargo | Toda Palavra | Dry | WERK |
|---|---|---|---|---|---|---|---|---|---|
| aeo | [#1473](https://github.com/envisioning/starlings/issues/1473) | [site#316](https://github.com/septena/site/issues/316) | [#1665](https://github.com/bipe-chat/bipe/issues/1665) | [#69](https://github.com/michellzappa/headroom/issues/69) | [#200](https://github.com/envisioning/envisioning.com/issues/200) | — | — | — | — |
| alerts | — | — | — | — | — | — | — | — | — |
| autonomy | — | — | — | — | — | — | — | — | — |
| changelog | — | — | — | — | [#130](https://github.com/envisioning/envisioning.com/issues/130) | — | — | — | — |
| every-platform | [#1454](https://github.com/envisioning/starlings/issues/1454) | [#1290](https://github.com/septena/septena/issues/1290) | [#1655](https://github.com/bipe-chat/bipe/issues/1655) | [#68](https://github.com/michellzappa/headroom/issues/68) | — | done ([#219](https://github.com/michellzappa/cargo/issues/219)) | — | — | — |
| factory | — | — | — | — | — | — | — | — | — |
| feature-map | [#1453](https://github.com/envisioning/starlings/issues/1453) | done ([#1289](https://github.com/septena/septena/issues/1289)) | [#1654](https://github.com/bipe-chat/bipe/issues/1654) | [#67](https://github.com/michellzappa/headroom/issues/67) | — | — | — | — | — |
| feedback | [#1436](https://github.com/envisioning/starlings/issues/1436) | [#1190](https://github.com/septena/septena/issues/1190) | [#1632](https://github.com/bipe-chat/bipe/issues/1632) | [#49](https://github.com/michellzappa/headroom/issues/49) | — | — | done ([#116](https://github.com/michellzappa/toda-palavra/issues/116)) | — | — |
| first-run | — | — | — | — | — | — | — | — | — |
| floor | [#1548](https://github.com/envisioning/starlings/issues/1548) | [#1802](https://github.com/septena/septena/issues/1802) | [#1705](https://github.com/bipe-chat/bipe/issues/1705) | [#73](https://github.com/michellzappa/headroom/issues/73) | [#666](https://github.com/envisioning/envisioning.com/issues/666), [vox-silici#24](https://github.com/envisioning/vox-silici/issues/24), [hindsight#126](https://github.com/envisioning/hindsight/issues/126) | — | — | — | — |
| gates | [#1435](https://github.com/envisioning/starlings/issues/1435) | [site#227](https://github.com/septena/site/issues/227) | [#1631](https://github.com/bipe-chat/bipe/issues/1631) | [#48](https://github.com/michellzappa/headroom/issues/48) | [#128](https://github.com/envisioning/envisioning.com/issues/128), [vox-silici#23](https://github.com/envisioning/vox-silici/issues/23), [hindsight#125](https://github.com/envisioning/hindsight/issues/125) | — | done ([#171](https://github.com/michellzappa/toda-palavra/issues/171)) | — | — |
| haptics | [#1475](https://github.com/envisioning/starlings/issues/1475) | [#1446](https://github.com/septena/septena/issues/1446) | [#1666](https://github.com/bipe-chat/bipe/issues/1666) | [#70](https://github.com/michellzappa/headroom/issues/70) | — | done ([#443](https://github.com/michellzappa/cargo/issues/443)) | — | — | — |
| house | [#1442](https://github.com/envisioning/starlings/issues/1442) | [#1203](https://github.com/septena/septena/issues/1203) | [#1639](https://github.com/bipe-chat/bipe/issues/1639) | [#57](https://github.com/michellzappa/headroom/issues/57) | — | — | [#180](https://github.com/michellzappa/toda-palavra/issues/180) | — | — |
| intake | — | — | — | — | — | — | — | — | — |
| languages | — | — | — | — | — | — | — | — | — |
| minis | — | — | — | — | — | — | — | — | — |
| operations | [#1439](https://github.com/envisioning/starlings/issues/1439) | [#1193](https://github.com/septena/septena/issues/1193) | [#1635](https://github.com/bipe-chat/bipe/issues/1635) | [#51](https://github.com/michellzappa/headroom/issues/51) | [#131](https://github.com/envisioning/envisioning.com/issues/131) | — | [#178](https://github.com/michellzappa/toda-palavra/issues/178) | — | — |
| privacy | [#1441](https://github.com/envisioning/starlings/issues/1441) | [#1201](https://github.com/septena/septena/issues/1201) | [#1638](https://github.com/bipe-chat/bipe/issues/1638) | [#56](https://github.com/michellzappa/headroom/issues/56) | — | — | [#179](https://github.com/michellzappa/toda-palavra/issues/179) | — | — |
| ratings | — | done ([#1813](https://github.com/septena/septena/issues/1813)) | done ([#1707](https://github.com/bipe-chat/bipe/issues/1707)) | — | — | — | done ([#313](https://github.com/michellzappa/toda-palavra/issues/313)) | — | [#99](https://github.com/michellzappa/werk/issues/99) |
| release | — | done ([#1803](https://github.com/septena/septena/issues/1803)) | done ([#1706](https://github.com/bipe-chat/bipe/issues/1706)) | — | — | — | — | — | [#136](https://github.com/michellzappa/werk/issues/136) |
| site | [#1433](https://github.com/envisioning/starlings/issues/1433) | [site#226](https://github.com/septena/site/issues/226) | [#1629](https://github.com/bipe-chat/bipe/issues/1629) | [#46](https://github.com/michellzappa/headroom/issues/46) | [#129](https://github.com/envisioning/envisioning.com/issues/129) | — | done ([#177](https://github.com/michellzappa/toda-palavra/issues/177)) | — | — |
| stack | — | — | — | — | — | — | — | — | — |
| store | [#1434](https://github.com/envisioning/starlings/issues/1434) | [#1143](https://github.com/septena/septena/issues/1143) | [#1630](https://github.com/bipe-chat/bipe/issues/1630) | [#47](https://github.com/michellzappa/headroom/issues/47) | — | — | [#176](https://github.com/michellzappa/toda-palavra/issues/176) | — | [#84](https://github.com/michellzappa/werk/issues/84) |
| telemetry | [#1437](https://github.com/envisioning/starlings/issues/1437) | [#1191](https://github.com/septena/septena/issues/1191) | [#1633](https://github.com/bipe-chat/bipe/issues/1633) | [#50](https://github.com/michellzappa/headroom/issues/50) | — | — | done ([#118](https://github.com/michellzappa/toda-palavra/issues/118)) | — | [#127](https://github.com/michellzappa/werk/issues/127), [#128](https://github.com/michellzappa/werk/issues/128) |
| verification | — | — | — | — | — | — | — | — | — |
| versioning | — | done ([#1142](https://github.com/septena/septena/issues/1142)) | [#1628](https://github.com/bipe-chat/bipe/issues/1628) | [#45](https://github.com/michellzappa/headroom/issues/45) | — | — | done ([#175](https://github.com/michellzappa/toda-palavra/issues/175)) | — | done ([#79](https://github.com/michellzappa/werk/issues/79)) |
| **open gaps** | 15 | 14 | 15 | 14 | 10 | 1 | 5 | 0 | 5 |

Open security issues (each target's security label):

| App | Open | List |
|---|---|---|
| Starlings | 51 | [envisioning/starlings](https://github.com/envisioning/starlings/issues?q=is%3Aissue+is%3Aopen+label%3Aarea%3Asecurity) |
| Septena | 0 | [septena/septena](https://github.com/septena/septena/issues?q=is%3Aissue+is%3Aopen+label%3Asecurity), [septena/site](https://github.com/septena/site/issues?q=is%3Aissue+is%3Aopen+label%3Asecurity) |
| Bipe | 170 | [bipe-chat/bipe](https://github.com/bipe-chat/bipe/issues?q=is%3Aissue+is%3Aopen+label%3Asecurity) |
| Headroom | 0 | [michellzappa/headroom](https://github.com/michellzappa/headroom/issues?q=is%3Aissue+is%3Aopen+label%3Asecurity) |
| Envisioning | 0 | [envisioning/envisioning.com](https://github.com/envisioning/envisioning.com/issues?q=is%3Aissue+is%3Aopen+label%3Asecurity), [envisioning/vox-silici](https://github.com/envisioning/vox-silici/issues?q=is%3Aissue+is%3Aopen+label%3Asecurity), [envisioning/hindsight](https://github.com/envisioning/hindsight/issues?q=is%3Aissue+is%3Aopen+label%3Asecurity) |
| Cargo | 0 | [michellzappa/cargo](https://github.com/michellzappa/cargo/issues?q=is%3Aissue+is%3Aopen+label%3Asecurity) |
| Toda Palavra | 0 | [michellzappa/toda-palavra](https://github.com/michellzappa/toda-palavra/issues?q=is%3Aissue+is%3Aopen+label%3Asecurity) |
| Dry | 0 | [michellzappa/dry](https://github.com/michellzappa/dry/issues?q=is%3Aissue+is%3Aopen+label%3Asecurity) |
| WERK | 0 | [michellzappa/werk](https://github.com/michellzappa/werk/issues?q=is%3Aissue+is%3Aopen+label%3Asecurity) |
<!-- adoption:end -->

Shared code adoption is tracked in [shared-code.md](shared-code.md) §5.

## 3. Light repos

<!-- light:start -->
Generated 2026-12-23 by `node tools/adoption.mjs --write` from `ops/light.json`. A link is an open adoption issue. "—" means the repo meets the standard. "n/a" means the standard does not apply (standards/factory.md §15).

| Repo | agents | changelog | versioning | gates | privacy | open gaps |
|---|---|---|---|---|---|---|
| [Murmur](https://github.com/michellzappa/murmur) | — | [#43](https://github.com/michellzappa/murmur/issues/43) | [#45](https://github.com/michellzappa/murmur/issues/45) | [#44](https://github.com/michellzappa/murmur/issues/44) | n/a | 3 |
| [Sift](https://github.com/michellzappa/sift) | [#55](https://github.com/michellzappa/sift/issues/55) | [#53](https://github.com/michellzappa/sift/issues/53) | [#53](https://github.com/michellzappa/sift/issues/53) | [#53](https://github.com/michellzappa/sift/issues/53) | [#56](https://github.com/michellzappa/sift/issues/56) | 5 |
| [Games](https://github.com/michellzappa/games) | — | [#3](https://github.com/michellzappa/games/issues/3) | [#3](https://github.com/michellzappa/games/issues/3) | [#3](https://github.com/michellzappa/games/issues/3) | [#3](https://github.com/michellzappa/games/issues/3) | 4 |
| [HouseKit](https://github.com/michellzappa/housekit) | [#15](https://github.com/michellzappa/housekit/issues/15) | n/a | n/a | — | n/a | 1 |
| [Tessellate](https://github.com/michellzappa/tessellate) | [housekit#15](https://github.com/michellzappa/housekit/issues/15) | [#4](https://github.com/michellzappa/tessellate/issues/4) | [#4](https://github.com/michellzappa/tessellate/issues/4) | [#4](https://github.com/michellzappa/tessellate/issues/4) | [#4](https://github.com/michellzappa/tessellate/issues/4) | 5 |
| [Lift](https://github.com/michellzappa/lift) | [housekit#15](https://github.com/michellzappa/housekit/issues/15) | [#6](https://github.com/michellzappa/lift/issues/6) | [#6](https://github.com/michellzappa/lift/issues/6) | [#6](https://github.com/michellzappa/lift/issues/6) | [#6](https://github.com/michellzappa/lift/issues/6) | 5 |
| [Clip](https://github.com/michellzappa/clip) | [housekit#15](https://github.com/michellzappa/housekit/issues/15) | [#3](https://github.com/michellzappa/clip/issues/3) | [#3](https://github.com/michellzappa/clip/issues/3) | [#3](https://github.com/michellzappa/clip/issues/3) | — | 4 |
| [Easy Subs](https://github.com/michellzappa/easysubs) | [housekit#15](https://github.com/michellzappa/housekit/issues/15) | [#4](https://github.com/michellzappa/easysubs/issues/4) | [#4](https://github.com/michellzappa/easysubs/issues/4) | [#4](https://github.com/michellzappa/easysubs/issues/4) | — | 4 |
| [TinyAppie](https://github.com/michellzappa/tinyappie) | [#84](https://github.com/michellzappa/tinyappie/issues/84) | [#85](https://github.com/michellzappa/tinyappie/issues/85) | [#87](https://github.com/michellzappa/tinyappie/issues/87) | [#86](https://github.com/michellzappa/tinyappie/issues/86) | n/a | 4 |
| [michellzappa.com](https://github.com/michellzappa/blog) | [#148](https://github.com/michellzappa/blog/issues/148) | n/a | n/a | — | [#149](https://github.com/michellzappa/blog/issues/149) | 2 |
| [Cartogram](https://github.com/michellzappa/cartogram) | [#3](https://github.com/michellzappa/cartogram/issues/3) | [#2](https://github.com/michellzappa/cartogram/issues/2) | [#2](https://github.com/michellzappa/cartogram/issues/2) | [#2](https://github.com/michellzappa/cartogram/issues/2) | — | 4 |
| [StarPath](https://github.com/michellzappa/StarPath-iOS) | [#6](https://github.com/michellzappa/StarPath-iOS/issues/6) | [#5](https://github.com/michellzappa/StarPath-iOS/issues/5) | [#5](https://github.com/michellzappa/StarPath-iOS/issues/5) | [#5](https://github.com/michellzappa/StarPath-iOS/issues/5) | [#5](https://github.com/michellzappa/StarPath-iOS/issues/5) | 5 |
| [Athanor](https://github.com/michellzappa/athanor) | [#2](https://github.com/michellzappa/athanor/issues/2) | [#1](https://github.com/michellzappa/athanor/issues/1) | [#1](https://github.com/michellzappa/athanor/issues/1) | [#1](https://github.com/michellzappa/athanor/issues/1) | [#1](https://github.com/michellzappa/athanor/issues/1) | 5 |
| [Labs](https://github.com/envisioning/labs) | [#35](https://github.com/envisioning/labs/issues/35) | n/a | n/a | — | [#36](https://github.com/envisioning/labs/issues/36) | 2 |
| [HearingCheck](https://github.com/michellzappa/hearingcheck) | [#1](https://github.com/michellzappa/hearingcheck/issues/1) | [#1](https://github.com/michellzappa/hearingcheck/issues/1) | [#1](https://github.com/michellzappa/hearingcheck/issues/1) | [#1](https://github.com/michellzappa/hearingcheck/issues/1) | — | 4 |
| [Apricity](https://github.com/michellzappa/apricity) | — | — | — | — | — | 0 |
<!-- light:end -->

## 4. Other apps

| App | Tier | Repo | Next step |
|---|---|---|---|
| tinyarcana, tinytram, tinyrain, Lofi Air | object | michellzappa/* | Changelog when next touched. |
| Signals, Research (and Core's own queue) | team | envisioning/* | Mapped in `envisioning/factory`; not a scheduled target (`core` is a code repo of `targets/envisioning.md` and hosts `research-loop`). |

A light repo or a client app becomes a target (a file in `targets/`) when it
gets a backend or a scheduled factory run. A new app of any tier starts from the standards
and the checklists at the end of each one.
