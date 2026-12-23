# Store presence: the house standard

Status: standard, 2026-12-01. Source: Bipe (`bipe-chat/bipe-shared`
`product/appstore.md`, `tools/check-appstore.mjs`; `bipe-chat/bipe-app`
`tools/asc.mjs`, `tools/play.mjs`, `tools/store-captures.mjs`;
`bipe-chat/bipe-web` `scripts/store-images.mjs`), Septena (`septena/studio`
`appstore/`, `scripts/gen-playstore-assets.swift`, `fastlane/Deliverfile`;
`septena/septena` `SeptaskUITests/ScreenshotTests.swift`,
`scripts/testflight-distribute.mjs`), Starlings (`scripts/release-notes.mjs`,
`scripts/check-testflight-age.mjs`), Headroom (`docs/appstore.md`,
`scripts/frame_appstore_screenshots.py`).

This standard covers what a person sees about an app before they install it:
the App Store listing, the Google Play listing, the TestFlight page, and the
Mac direct download page, and the steps from an app record to an App Store
submission (section 11). It does not cover the release cut: see the
[versioning standard](versioning.md).

Each rule names the app that does it best today, in brackets:
**[B]** Bipe, **[Se]** Septena, **[St]** Starlings, **[He]** Headroom,
**[G]** the games monorepo (`michellzappa/games`: EST, SEEP, DIG, ALIBI). A rule
with no tag is new. The "Defaults" section lists each choice this standard
made and the reason.

Write rules for agents in ASD-STE100 technical English.

## 1. Terms

Use these words and no synonyms.

| Term | Meaning |
|---|---|
| **store** | The App Store, Google Play, TestFlight, or the Mac direct download page. |
| **listing** | All text and answers that a store shows about the app: name, subtitle, descriptions, keywords, URLs, categories, privacy answers, age rating, accessibility, beta description. |
| **listing file** | The one file in the repo that holds the listing. |
| **capture** | A raw PNG of one app screen, made by a tool. |
| **panel** | One framed store image: a capture with a title, a sub line and a background, at an exact store size. |
| **renderer** | The tool that makes panels from captures and the listing file. |
| **upload tool** | The tool that sends the listing and the panels to a store through the store's API. |
| **notes** | The per-build text: App Store "What's New", Play "What's new", TestFlight "What to Test", the Mac update feed notes. |
| **submission** | A request to a store to review or release a build: App Review, beta review of an external group, a Play track promotion, a public release. |

## 2. The listing is a file

- One listing file holds the whole listing for every store and every locale.
  [B] (`product/appstore.md`)
- The listing file lives in the repo that every client of the app reads: the
  shared repo when the app has one, else the app repo. [B] (`bipe-shared`)
- New apps name it `store/listing.md`. An app that keeps it elsewhere names
  the path in its target playbook.
- Format [B]:
  - `## Platform: <iOS|macOS|Android|TestFlight> (<bundle id or package>)`
    starts a store.
  - `### <field>` before the first locale is a field for every locale.
  - `### <locale>` (for example `en-US`, `pt-BR`) starts a locale.
    `#### <field>` is a field of that locale.
  - Field names are the store API names: `name`, `subtitle`,
    `promotional_text`, `description`, `keywords`, `support_url`,
    `marketing_url`, `privacy_url`, `copyright`, `primary_category`,
    `secondary_category` for Apple; `title`, `short_description`,
    `full_description` for Play; `beta_description`, `feedback_email` for
    TestFlight.
  - `## App Privacy`, `## Data Safety`, `## Age rating` and
    `## Accessibility` hold the store questionnaires as tables. [B]
  - `## Screenshots` holds one table per locale: the panels in store order,
    with `slug`, `feature`, `title` and `sub`. [B] [Se]
- The listing file holds no notes. Notes come from the changelog (section 5).
- A text in the listing claims only what the shipped build does. A panel
  names a feature id from the app's feature registry. The check fails on a
  feature that is planned on that platform. [B] (`parity.json`)
- Every listing field passes the humanizer skill before it merges. No em or
  en dashes. [B] [Se]
- Nobody edits a generated file (fastlane `.txt`, a rendered panel, a
  generated accessibility table). The tools write them.
- Nobody types listing text into App Store Connect or the Play Console.
  Apple App Privacy goes through `asc web privacy` (section 11.5). Play Data
  Safety has no store API: the upload tool prints the answers from the
  listing file, and mz enters them as printed. The listing file stays the
  source.

## 3. The listing check

One check reads the listing file and fails on any of these. It runs in CI on
every PR that touches the listing file or the panels. [B]
(`check-appstore.mjs`) [Se] (`validate.mjs`)

- A field over its store limit. Apple: name and subtitle 30, promotional text
  170, description 4000, keywords 100. Play: title 30, short description 80,
  full description 4000.
- A locale that the app ships with a missing field.
- A space after a keyword comma, an empty keyword, a repeated keyword, or a
  keyword word already present in `name` or `subtitle` (Apple combines tokens
  across fields).
- An em dash, an en dash, or a `<placeholder>` in any field.
- A panel for a feature that does not ship on that platform.
- A panel title or sub over its line limit.
- Sample data in a panel that the app's own logic does not back. [B]
- Privacy answers that contradict the app's privacy manifest
  (`PrivacyInfo.xcprivacy`) or the privacy policy page. New.

## 4. Panels

### 4.1 Captures

- A tool makes every capture. Nobody takes a screenshot by hand.
- A capture shows the sample cast in demo mode. It never shows real data, a
  real account, a real name or a real number. The cast is the one cast of the
  [minis standard](minis.md) §3.2.
- Phone screens that have a mini come from the mini stills
  ([minis standard](minis.md) §11). [B] [Se] (`export-scenes.mjs`)
- A screen with no mini (iPad, Mac, watch, Android) comes from a UI test in
  demo mode. [Se] (`ScreenshotTests`, `MacScreenshotTests`) [B] (Compose
  preview screenshot tests, `store-captures.yml`)
- A capture has a fixed clock (9:41), a full battery and full signal, and the
  light appearance. [Se] (`capture.sh`, `simctl status_bar`)
- The capture tool writes captures to `<raw>/<device>/<appearance>/<locale>/<slug>.png`.
  [B]

### 4.2 The renderer

- One renderer per app makes every panel from the captures and the
  `## Screenshots` table. Panel text comes from the listing file, never from
  the renderer's code. [B] [Se]
- The renderer writes each panel at the exact store size, as PNG, RGB, no
  alpha. [B] [Se]
- The renderer stops on a missing, blank or wrong-size capture. It never
  writes a placeholder. [B] (a blank iPad set once passed the size checks in
  another app)
- The renderer writes a `manifest.json` with each panel's slug, size and
  SHA-256. [Se] [B]
- The rendered panels are generated files. A repo commits them only when the
  upload tool runs where the renderer cannot (for example CI with no browser).

### 4.3 Store sizes

| Device | Size (px) | When |
|---|---|---|
| iPhone 6.9" | 1320 x 2868 | Every iOS app. App Store Connect scales it to the smaller iPhones. |
| iPad 13" | 2064 x 2752 | When the app runs on iPad. |
| Mac | 2880 x 1800 | Every Mac app, on the Mac App Store or on the download page. |
| Apple Watch | 410 x 502 | When the app has a watch app. |
| Play phone | 1080 x 1920 | Every Android app. |
| Play feature graphic | 1024 x 500 | Every Android app. |
| Play icon | 512 x 512 | Every Android app. |

Apple takes 1 to 10 panels per device. Play takes 2 to 8 phone panels: the
first 8 rows of the table. [B]

### 4.4 Play graphics come from the same panels

The Play phone panels, the feature graphic and the Play icon come from the
same captures, the same table and the same app icon source as the Apple
panels. No second design. [Se] (`gen-playstore-assets.swift`) [B]
(`store-images.mjs --device play-phone`, `play-feature`)

### 4.5 The Mac download page

The Mac direct download page shows the Mac panels and the listing text. It
reads them from the listing file and the renderer output, not from a second
copy in the site. The update feed notes come from the changelog (section 5).

## 5. Notes come from the changelog

- Every store's notes come from the changelog tool:
  `node vendor/factory/changelog.mjs --notes <version> --plain`, or
  `--notes next --plain` before the version exists. See
  [changelog standard](changelog.md) §4.3. [St] (`release-notes.mjs`,
  `build-ios.sh --upload`) [He]
- The upload tool sets TestFlight "What to Test" from the notes for every
  build that goes to an external group. A device build or an internal build
  may use a fixed line.
- Nobody writes notes in the listing file, in a script constant, or in a
  store form.

## 6. The upload tool

- One upload tool sends the listing and the panels to each store through the
  store's API: the App Store Connect API and the Google Play Developer API.
  [B] (`asc.mjs`, `play.mjs`)
- It uses Node built-ins only. No fastlane, no browser. [B]
- `--dry-run` prints what it would send and needs no key. [B]
- It uploads to the editable version only: the App Store version in
  "Prepare for Submission", a Play edit that it commits without a track
  change, the TestFlight beta app localization.
- It never creates an app record, never registers a bundle ID, never changes
  a capability, never uploads a binary and never makes a submission. [B]
- It never prints a key or a token. [B] [Se]

## 7. Credentials

- Keys live in CI secrets, or on mz's Mac in the keychain or under
  `~/.appstoreconnect/` (mode 600). Never in the repo, never in a log, never
  in chat. [Se] (`asc-key.sh`) [B]
- CI secret names:

  | Secret | Holds |
  |---|---|
  | `APPLE_API_KEY` | The App Store Connect API key (`.p8` text). |
  | `APPLE_API_KEY_ID` | Its key ID. |
  | `APPLE_API_ISSUER_ID` | Its issuer ID. |
  | `PLAY_SERVICE_ACCOUNT_JSON` | The Play service account JSON key. |

- The App Store Connect key has the App Manager role, not Admin. The Play
  service account has release and listing rights for the one app only.
- mz makes and rotates the keys. An agent asks for a missing key as a
  `ready-for-human` issue with the exact step.

## 8. Who does what

| Step | Who |
|---|---|
| Edit the listing file, the panel table, the captures, the renderer | Agent, in a PR |
| Run the check, the capture tool and the renderer | Agent or CI |
| Upload the listing and the panels to the editable version | Agent or CI, on `main` only |
| Enter App Privacy or Data Safety answers that have no API | mz, from the tool's printout |
| A submission: App Review, beta review, a Play track promotion | Agent, with the release tool, when mz asks for it (section 11) |
| A release of an approved version, a phased rollout | **mz** |
| Price and availability: the house default (section 11.3) | Agent, with the release tool |
| A price or availability other than the house default, the public TestFlight link | **mz** |
| A new app record | **mz**, in the App Store Connect web form (section 11.2) |
| Make or rotate a key | **mz** |

- Store text is outward-facing. A change to the meaning of the listing (a new
  claim, a new name, a new category, a new privacy answer) is a question for
  mz ([factory standard](factory.md) §2). A fix of a typo, a limit or a
  dash is a default.
- A store refusal (App Review, Play review) becomes an issue with the
  refusal text and the guideline number.

## 9. TestFlight build age watch

- An app with a TestFlight external group runs a weekly check of its newest
  build's age. It warns mz when the build is older than 75 days. TestFlight
  builds expire at 90 days. [St] (`testflight-age.yml`,
  `check-testflight-age.mjs`)
- The warning follows the [alerts standard](alerts.md).

## 10. Checklist for a new app

1. Make `store/listing.md` (or the shared repo's path) in the section 2
   format, with every store and locale the app ships.
2. Add the listing check to CI (section 3).
3. Add the sample cast and demo mode, and the mini stills or UI tests that
   make the captures (section 4.1).
4. Add the renderer with the section 4.3 sizes and the Play graphics
   (section 4.4).
5. Add the upload tool with `--dry-run` (section 6). Point the notes at the
   changelog tool (section 5).
6. Ask mz for the keys (section 7) as one `ready-for-human` issue.
7. Add the TestFlight age watch when the app has an external group
   (section 9).
8. Name in the target playbook only what differs from this standard: the
   listing file path, the stores, the devices.


## 11. Release with asc (Apple)

The release tool takes an iOS app from an app record to an App Store review
submission. It is one script per app repo, and it uses `asc`, the App Store
Connect CLI. [G] (`scripts/release.sh`, `scripts/upload-build.sh`,
`appstore/render.sh`)

### 11.1 The tool

- One command does every step: `scripts/release.sh <app>`. With `--submit`
  it also makes the review submission.
- Every step reads App Store Connect first and does only what is missing.
  After a failure, fix the cause and run the same command again. Nobody
  finishes a step by hand in the web UI.
- The tool stops at the first step it cannot do, with one line that says the
  cause and the fix.
- The tool reads the app's facts from one file per app (name, bundle ID,
  scheme, version, purchase product ID, leaderboards). [G] (`app.json`)
- The tool never prints a key, a token, a password or the review phone
  number.

### 11.2 The steps, in order

| Step | What the tool does | Fails when |
|---|---|---|
| record | Reads the app ID from the app file. | No app ID: mz makes the record (below). |
| setup | Sets name, subtitle, categories, the content rights answer, the price, the age rating, the Game Center detail and the leaderboards with an en-US localization. | |
| available | Sets the house availability (11.3). | |
| purchase | Makes the support purchase if it is missing: price, version localization (45 characters at most), the same territories as the app, the review screenshot (the `support` capture). | The capture is missing. |
| build | Finds the build with the repo's build number. If it is missing: archives, exports with the App Store profile (11.4), uploads to TestFlight and waits for processing. | Archive or export fails. |
| listing | Renames the editable version to the marketing version, applies the listing, attaches the build, turns on Game Center for the version when the app has the Game Center entitlement (App Review refuses the version without it), uploads the panels. | The listing check fails. |
| review | Sets the copyright and the App Review contact and notes. | No contact in the secrets file. |
| privacy | Applies and publishes the App Privacy answers from a file (11.5). | No web session. |
| check | Runs `asc validate`. | A blocking issue. |
| submit | Only with `--submit`. Makes one review submission with the version, the purchase version and every leaderboard version that is not live, and sets the release type to manual. | |

mz makes a new app record in the App Store Connect web form, because the
API cannot: Apps, New App, iOS, the store name, the bundle ID, the SKU, full
access. Then the agent puts the app ID in the app file and runs the tool.

### 11.3 House availability and price

- Every territory except China mainland, for every app, game or not.
  China mainland asks for an ICP filing (any app) or a government ISBN (a
  game with an in-app purchase). The house files neither.
- This is decided (mz, 2026-12-09). Never ask mz about China mainland. Take
  it out of the app's availability and its in-app purchases, and turn on
  new territories.
- The app is free. The support purchase is a non-consumable at USD 9.99 in
  the same territories as the app.

### 11.4 Signing

- The Mac that signs holds the Apple Distribution certificate and its
  private key in the keychain.
- Xcode on that Mac has no signed-in account, and the API key has no
  cloud-signing permission, so automatic export fails. The tool makes one
  App Store profile per app through the API (`asc profiles create
  --profile-type IOS_APP_STORE`), named "<app> App Store", installs it, and
  exports with manual signing. [G]
- The archive and the export take the machine lock (`build-lock`).

### 11.5 App Privacy as a file

- `appstore/<app>/privacy.json` holds the App Privacy answers in the `asc
  web privacy` format. The tool applies and publishes it.
- `asc web privacy` needs an Apple web session. mz signs in once per Mac
  with `asc web auth login`. That is a first-time login, a hand step.
- The answers match the privacy manifest and the privacy page. A change of
  meaning is a question for mz (section 8).

### 11.6 Pre-submission build checks (iOS)

Verify these four items in the release build before submitting to App Review:

- `CFBundleLocalizations` in the final `Info.plist` lists every shipped locale.
- Every app with in-app purchases exposes a working **Restore Purchases** action.
- Every app with user accounts exposes an in-app **delete account** flow (Apple Guideline 5.1.1(v)).
- If the app includes an attribution or ads SDK, the build requests ATT permission before it initializes the SDK.

### 11.7 After the submission

- App Review approves, then mz releases the version.
- A rejection becomes an issue with the refusal text and the guideline
  number (section 8).

## Defaults

Where the apps disagree, this standard picks one way. mz can overrule each.

1. **Listing format.** Septena keeps the copy in a Markdown file that a
   script turns into fastlane files; Bipe keeps one Markdown file with
   platform, locale and field headings, plus the questionnaires and the panel
   table; Headroom keeps a Markdown page for people to paste from.
   **Choice:** Bipe's format. **Reason:** one file holds every store and
   locale, and its check already enforces limits, claims and voice.
2. **File path.** Bipe `product/appstore.md`, Septena
   `docs/APPSTORE-SEPTASK.md` in studio, Headroom `docs/appstore.md`.
   **Choice:** `store/listing.md` for new apps; existing apps keep their path
   and name it in the target. **Reason:** a fixed path lets a shared tool find
   it, and a move is not worth churn in a working app.
3. **Upload tool.** Septena uses fastlane `deliver`; Bipe uses Node scripts
   over the store APIs. **Choice:** Node built-ins over the APIs (Bipe).
   **Reason:** the house allows no dependencies, the scripts run in CI on
   Linux, and they have tests.
4. **Notes.** Bipe and Septena hold the TestFlight text in a script constant;
   Bipe also holds `release_notes` in the listing file; Starlings and
   Headroom read the changelog. **Choice:** the changelog (Starlings).
   **Reason:** one source, and the changelog standard already requires it.
5. **Capture source.** Septena and Bipe build phone panels from the site's
   mini stills, and use UI tests for the rest; Headroom frames simulator
   captures. **Choice:** mini stills where a mini exists, a UI test in demo
   mode for the rest. **Reason:** the minis standard already makes the
   stills, and a UI test is the only tool that reaches a screen with no mini.
6. **Play phone size.** Septena 1080 x 2156, Bipe 1080 x 1920.
   **Choice:** 1080 x 1920. **Reason:** Google Play asks for 9:16 phone
   screenshots for its recommendation surfaces.
7. **Age alert.** **Choice:** 75 days (Starlings). **Reason:** it leaves two
   weeks to ship a new build before the 90-day expiry.
8. **Committed panels.** Bipe commits captures, Septena commits neither.
   **Choice:** commit captures, not panels. **Reason:** captures need a
   simulator or a browser; panels are cheap to render again.
9. **Release tool.** Bipe's upload tool never makes a record, a purchase or
   a submission; the games ran each step as a separate command and did
   availability, the purchase and the leaderboard review items in the web
   UI. **Choice:** one rerunnable `asc` script from record to submission
   (games). **Reason:** every step has an API, so a step done by hand is a
   step the next release guesses again. `asc` is the one CLI that covers
   records, signing, purchases, Game Center and review submissions.
