# Shared code

Status: decided 2026-12-03. Source: a read of every app's `origin/main` on
2026-12-03 (Starlings 6b4272517, Septena 848fb7ce1, septena/site 0eb790e8,
bipe-api 3ad8107, bipe-web c5a5185, bipe-shared 415deeb, bipe-app 4d18e706,
Headroom f60c919, housekit, Sift, the helpers, games, Cartogram, StarPath,
Murmur, Toda Palavra, michellzappa.com, envisioning.com).

The standards say what every app does. This document says where the code
for it lives, so that the apps share one copy and not one copy each.

Write rules for agents in ASD-STE100 technical English.

## 1. The rule

- Logic that two apps need and that does not depend on one app's domain
  lives once, in one of the homes below. An app passes in its own
  endpoints, strings and brand.
- Before an agent writes a helper in an app repo, it searches the homes.
  When the helper is generic, it adds it to the home and uses it from there.
- A copy in an app repo is allowed only as a vendored file that the home
  wrote. A hand edit fails the check.
- Domain logic stays in the app: data models, network clients, onboarding,
  paywalls, design tokens, registries.

## 2. The homes

| Home | Holds | Language | How apps get it |
|---|---|---|---|
| `michellzappa/factory` `lib/*.ts` | Runtime code for Workers and Node servers | TypeScript, Web Crypto and `fetch` only | Vendored by `tools/sync.mjs --lib <dir>` |
| `michellzappa/factory` `services/*` | Workers that several apps call, such as [support](../services/support/README.md) | TypeScript, no dependencies; may import `lib/` | Not vendored: apps call the deployed Worker |
| `michellzappa/factory` `tools/*.mjs` | Scripts for repos and CI | Node built-ins only | Vendored by `tools/sync.mjs` into `vendor/factory/` |
| `michellzappa/housekit` | Client code for Apple platforms | Swift 6 package | SwiftPM, pinned by `exactVersion` tag |

Kotlin has no home yet. Three Android apps repeat the support screen (about
2,000 lines). A Kotlin home needs a publishing path; it is the next home
after the Swift support kit lands.

## 3. Rules for `lib/`

- No imports. Web Crypto, `fetch`, `Request`, `Response`, `TextEncoder` only.
  The servers differ: Hono on Workers (Septena, Murmur, Toda Palavra), Hono on
  Node in Docker (bipe-api), raw Workers (Starlings).
- No Zod. The apps use Zod 3 and Zod 4. A `lib/` file validates with plain
  functions that return `{ ok, value }` or `{ ok, errors }`. An app may wrap
  the result in its own Zod schema.
- Only erasable TypeScript (no `enum`, no `namespace`), so Node runs the tests
  with no build step.
- It compiles under the strictest settings of any app: `strict`,
  `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`. CI runs `tsc` on
  `lib/`.
- Every file has a test in `tests/`.
- A repo whose build reads only `src/` vendors into `src/vendor/factory`
  (bipe-api). Others use `vendor/factory/lib` or the dir their build reads.

## 4. Rules for HouseKit

- HouseKit grows from the Mac helper package into the client package for
  every app. Platforms: macOS 14, iOS 17, watchOS 10.
- Targets:
  - `HouseKitCore`: Foundation only. Build info, the changelog JSON decoder
    ([changelog.md](../standards/changelog.md)), Keychain item, telemetry
    week engine ([telemetry.md](../standards/telemetry.md) §5), MetricKit
    reporter (§6), support wire, request id recorder, diagnostics and
    redaction ([feedback.md](../standards/feedback.md) §3).
  - `HouseKitUI`: SwiftUI on every platform. Changelog view, version line,
    support screen, error notice with `Get help`.
  - `HouseKit`: the Mac chrome that exists today (menu bar plate, settings
    window, hotkeys, launch at login).
  - `HouseKitSparkle`: as today.
- An AppKit app hosts `HouseKitUI` views in `NSHostingView`.
- Apps pin a tag. Never `branch: main`: Starlings pins its two Envisioning
  packages to `main`, and its AGENTS.md lists the stale checkouts that cause.
- An app below the platform floor (Cartogram: iOS 16, macOS 13) raises its
  floor or does not use the package.

## 5. Backlog, in order

Each row is an issue. Value is the number of copies it removes.

| # | Home | Piece | Replaces | Issue |
|---|---|---|---|---|
| 1 | factory `lib/` | `app-intake.ts`: the Starlings app channel, sign, verify, validate | St contract, Se `support/starlings.ts`, Bi `bug-reports.ts` | done; adoption: starlings#1438, septena#1192, bipe#1634 |
| 2 | HouseKit | Support kit: door, screen, diagnostics, request id, `Get help` | 5 apps, about 3,500 Swift lines | housekit#8 |
| 3 | HouseKit | Telemetry week engine | He, Sift, games, Se | housekit#8 |
| 4 | HouseKit | Changelog decoder and view, version line | HouseKit markdown reader, He iOS copy, Se, Bi, 7 version wordings | housekit#8 |
| 5 | factory `lib/` | `service-jwt.ts`: App Store Connect, APNs, Google service account | 6+ copies, 3 inside Starlings | done; adoption: septena#1209 |
| 6 | factory `lib/` | `ai-traffic.ts` (`plausible-proxy.ts` and twin helpers next) | St (`analytics.ts`), Se (`ai-traffic-data.mjs`); `michellzappa.com` | `ai-traffic.ts` done; #73 open for `plausible-proxy.ts` and twin helper |
| 7 | factory `tools/` | `site-check.mjs` | Se `check-agent-access.mjs`; `bipe-web`, Toda Palavra, `michellzappa.com` | done (#15) |
| 8 | factory `tools/` | `deploy-check.mjs`: stamp the commit, compare live with `main`, retry, revert | St `write-build-info.mjs`, Bi `check-deploy-source.sh` | done (#74); adoption: one sync PR per app that stamps its build |
| 9 | factory `tools/` | `uptime.mjs` and `ops/uptime.json`, one job on mz-mini | Bi `uptime-check.sh` | #75 |
| 10 | factory `tools/` | `migrations.mjs`: order and the destructive marker | St `check-migrations.mjs`; Se and He have none | #76 |
| 11 | factory `tools/` | `release-secrets.mjs` | St and He `setup-release-secrets.sh` | #77 |
| 12 | HouseKit | Keychain item and MetricKit reporter | 7 Keychain wrappers, St and Se MetricKit | housekit#8 |
| 15 | HouseKit | RatingPrompt pacing engine and StoreKit trigger ([ratings.md](../standards/ratings.md)) | Se, Bi, TP, games, light iOS apps | done (housekit#18, v0.3.0); adoption: one PR per app |
| 14 | factory `tools/` | `version.mjs`: version, build number, odometer, xcconfig, Gradle, release green | St and He `version-env.sh` (174 lines differ), St `check-release-green.mjs`, Se `stamp-version.sh`, Bi `version.json` | done; adoption in each versioning issue |
| 13 | factory `tools/` | Store upload (`asc.mjs`, `play.mjs`) on top of #5 | Bi tools, Se fastlane | store.md |
| later | | Copy lint engine, icon size table, screenshot framing, registry emit helpers, Kotlin support kit, mail sending | | |

Not shared, on purpose: network clients, design tokens, onboarding, paywalls,
deep links, widgets, rate limit storage, CSP, OG card engines.

## 6. Duplication inside one repo

Fix these in the app repo; they do not need a home:

- Starlings: three copies of `google-oauth.ts`, `check-production-config.mjs`
  and `check-central-auth-fixture.mjs`. #5 replaces the first.
- Septena: `attest.ts` twice (`community-worker`, `reports-worker`), Apple
  identity twice.

## 7. How a change reaches the apps

1. Change the home. CI runs the tests (and `tsc` on `lib/`).
2. factory: run `node tools/sync.mjs <repo>` for each app that vendors it, one
   PR per repo. HouseKit: tag a release, then bump the pin in each app, one
   PR per repo.
3. The app's verify runs `vendor/factory/changelog.mjs --check`, which also
   fails on a hand edit of any vendored file, `lib/` included.

## Decisions

1. **Vendor, do not publish.** The bytes sit in each repo, so Workers Builds,
   Vercel, Docker and the Brazil node fetch nothing at build. Publishing to a
   registry adds tokens in four GitHub orgs; envisioning.com already vendors
   a tarball because GitHub Packages broke its installs.
2. **HouseKit, not a second Swift package.** Seven Mac apps already pin it by
   tag. Its macOS-only platform is why Headroom copied its changelog code to
   iOS, and the copy drifted.
3. **No Zod in `lib/`.** The apps are split between Zod 3 and Zod 4, and
   bipe-api builds only `src/`. Plain validators work everywhere.
4. **MIT.** factory and HouseKit are MIT. MIT files may sit in Bipe's AGPL
   repos.
5. **Public homes.** Both repos are public, so every org can read them with
   no token. They hold no secrets and no app domain logic.
