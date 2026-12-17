# Release: the house standard

Status: standard, 2026-12-17. Source: mz, 2026-12-17, one release path for
every app; the best parts of Septena (a release tag ships to Play) and Bipe
(no stored Play key).

How a build reaches people. [versioning](versioning.md) says which commit
ships and what it is called. This standard says how the bytes get to a store.
It covers Android to a store, and the signature of a Mac app installed from a
checkout. TestFlight, the App Store and the Mac download follow
([#231](https://github.com/michellzappa/factory/issues/231)).

Write rules for agents in ASD-STE100 technical English.

---

## 1. Android to Google Play

- **One workflow:** `.github/workflows/play-release.yml` in this repo. An app
  calls it. An app does not write its own build or upload steps.
- **A release tag ships.** The app's caller runs on a pushed `v*` tag and on a
  manual run from `main`. An app with a launch gate keeps its own trigger and
  runs the gate in a job before the shared one (Bipe).
- **What differs goes in three places,** not in a copy of the workflow:
  `variant` (the Android build variant), `prepare` (a script for Gradle
  properties and release notes) and the app's own jobs before or after the
  shared one (tests, a direct APK, a production promotion).
- **No stored Play key.** GitHub signs in to Google through Workload Identity
  Federation. The provider accepts only that app's repo and its `play-release`
  environment.
- **One service account per app,** with release rights on that app only.
- **Play App Signing.** Google holds the app signing key. The repo holds only
  the upload key, as environment secrets that `main` and `v*` tags can read.
- **The caller names the two secrets.** `secrets: inherit` passes nothing to a
  workflow in another organisation, and the upload key arrives empty. A named
  secret reaches the shared job, also when the value is only in the
  environment.
- **The app chooses its audience:** `track` is `internal`, `alpha`, `beta`
  (open testing) or `production`. A move to a wider track is mz's decision.
- **A direct APK is off by default.** An app that offers one says so in its
  playbook and builds it in its own job. Septena does.
- **By hand, once per new app:** Play takes the first bundle only in the Play
  Console (`upload: false` builds it), and the first review is sent there.

The caller, in the app repo:

```yaml
name: Android release
on:
  push:
    tags: ['v*']
  workflow_dispatch:
concurrency:
  group: android-release
  cancel-in-progress: false
permissions:
  contents: read
  id-token: write
jobs:
  play:
    uses: michellzappa/factory/.github/workflows/play-release.yml@main
    secrets:
      PLAY_UPLOAD_KEYSTORE_B64: ${{ secrets.PLAY_UPLOAD_KEYSTORE_B64 }}
      PLAY_UPLOAD_KEYSTORE_PASSWORD: ${{ secrets.PLAY_UPLOAD_KEYSTORE_PASSWORD }}
    with:
      package: app.example
      name: example
      track: internal
```

The app's Gradle release signing reads `UPLOAD_STORE_FILE` and
`UPLOAD_STORE_PASSWORD`.

## 2. Checklist for a new app

- The upload key: a script in the repo makes it, keeps it in the keychain and
  sets the two secrets (Toda Palavra `scripts/play-upload-keystore.sh`).
- A Google service account, a Workload Identity provider for the repo, and
  the account invited in Play Console for this app.
- The variables `PLAY_WIF_PROVIDER` and `PLAY_SERVICE_ACCOUNT` in the
  environment `play-release`.
- The caller workflow above. `node tools/floor.mjs --repo <owner/name>` passes
  `android-release`.

## 3. A Mac app installed from a checkout

This applies to every Mac app a person installs from a build on their own Mac,
with or without a store release. *(Dry `scripts/install-mac`.)*

- **Sign with a team certificate. Never install an ad-hoc build.** macOS sees
  each ad-hoc build as a new app. It asks for the keychain password, Photos and
  other permissions again after every install.
- **Use Developer ID Application of the house team (`992N457T8D`).** Its
  designated requirement names the team, not the build, and a renewed
  certificate keeps it.
- **Sign in the install script** (`CODE_SIGN_STYLE=Manual`,
  `CODE_SIGN_IDENTITY="Developer ID Application"`, `DEVELOPMENT_TEAM`), so CI
  builds without certificates stay as they are.
- **Fail closed.** The script stops when the certificate is missing, and checks
  `TeamIdentifier` on the built app before it replaces the installed one.
- **The first signed install asks once more.** The person allows the keychain
  and permission prompts once. Later installs do not ask.

