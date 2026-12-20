# Rating prompts: ask once, unfiltered, after real value

Status: standard, 2026-12-19. Source: `playbooks:growth/launch-week.md` §5,
Apple App Review Guidelines §3 and §3.2.2(x), Google Play In-App Review policy,
and the Septena reference implementation.

An app that ships in the App Store, Mac App Store or Google Play needs ratings
from people who actually use it. Asking on first open annoys new users. Gating
the prompt behind a "do you like the app?" screen violates store policy. This
standard gives every store-shipping app one unfiltered native prompt, one
pacing policy, one file home, and one check.

It applies to iOS, iPadOS, Mac App Store and Android apps. It does not apply to
tvOS, watchOS, web, or Mac apps distributed only outside the Mac App Store.
Marketing and launch-week timing live in `playbooks:growth/launch-week.md` §5.

Write rules for agents in ASD-STE100 technical English.

---

## 1. Terms

| Term | Meaning |
|---|---|
| **rating prompt** | The operating system's native in-app rating sheet: StoreKit on Apple, Google Play In-App Review on Android. |
| **satisfaction moment** | A completed user action that delivers the app's core value, at a natural pause. |
| **prompt file** | A source file with `RatingPrompt` or `ReviewPrompt` in its name (`RatingPrompt.swift`, `RatingPrompt.kt`). Only a prompt file calls a platform review API. |
| **pacing** | The client-side rules that decide when a satisfaction moment may ask the OS to show the rating prompt. |

## 2. Never filter, never ask for 5 stars, never reward

- Never put a pre-prompt or sentiment gate before the rating prompt (for
  example "Do you enjoy `<App>`?" that sends happy users to the store and
  unhappy users to support). Apple App Review Guidelines §3 names filtered
  feedback as manipulation, with expulsion from the Developer Program as the
  penalty. Google Play enforces the same neutral-prompt rule.
- Never ask for a specific rating (such as "Give us 5 stars").
- Never reward, incentivize or lock any feature behind a rating (Apple App
  Review Guidelines §3.2.2(x)).
- Keep the support door ([feedback.md](feedback.md)) separate and always
  reachable from Settings and error notices. Never attach it as a branch of a
  rating prompt.

## 3. Modern native APIs only, only in the prompt file

Only a prompt file calls a platform review API. Every screen calls the app's
prompt helper by event name.

- **Apple (iOS 17+, iPadOS 17+, macOS 14+):** SwiftUI
  `@Environment(\.requestReview)` or StoreKit `AppStore.requestReview(in:)`.
  Never call deprecated `SKStoreReviewController.requestReview()` or
  `SKStoreReviewController.requestReview(in:)`.
- **Android:** Google Play In-App Review
  (`ReviewManagerFactory.create(context)` -> `requestReviewFlow()` ->
  `launchReviewFlow(activity, reviewInfo)`). Never treat flow completion as
  proof that the user saw or submitted a rating.
- **No custom rating UI.** Do not build a custom star picker or modal dialog.
  The OS owns the sheet and its annual quota (Apple: up to 3 prompts in 365
  days; Google Play: throttled silently by Play).
- **Direct Mac builds:** A Mac app distributed both on the Mac App Store and
  as a direct download skips the native prompt in direct builds.

## 4. When to ask, and when not to

Ask right after a **satisfaction moment** that the person completed themselves,
at a natural pause:

- Task app (Septena): right after completing a task.
- Messenger (Bipe): right after returning to the chat list following a steady
  streak of sent messages.
- Reader / devotional app (Toda Palavra): right after finishing a reading or
  sharing a verse.
- Game (EST, SEEP, DIG, ALIBI): on the post-round screen after a completed
  round or a new best score.

Never ask:

- On first open or during onboarding.
- Mid-task, while typing, or while a sheet or modal is open.
- After a destructive action (delete, sign out, cancel).
- After an error, a failed sync, or a crash.
- In demo mode, UI tests, or screenshot captures (`--demo`, UI-test launch
  arguments, or debug capture flags disable the prompt).

## 5. Pacing defaults

The prompt file enforces these defaults locally, in addition to the OS quota.
An app may tune `minEvents` for its own cadence, and records any change in its
prompt file.

| Rule | Default | Why |
|---|---|---|
| `minInstallDays` | `3` | Do not ask on day 0 or day 1 before a real habit forms. |
| `minEvents` | `5` | Require repeated core value, not a single tap. |
| `minActiveDays` | `2` | Require at least two distinct calendar days of use. |
| `cooldownDays` | `60` | Space requests so an annual OS quota of 3 lasts the year. |
| `errorQuietHours` | `24` | Never ask within 24 hours of a recorded user-facing error. |
| `settleDelay` | `1.5 s` | Ask when the burst ends, not mid-burst. See below. |

**Settle delay.** The prompt file does not ask the OS at the satisfaction
event. It waits `settleDelay` after the latest event. A new event inside the
window restarts the wait. The sheet then appears when the person pauses, after
the completion animation ends. An error, an undo, a delete or any other
friction inside the window drops the pending request (`recordError`,
`cancelPending`). The request counts against `cooldownDays` when pacing
passes, not when the sheet appears.

- Record `firstLaunchAt` on first run, `lastPromptAt` whenever the prompt helper
  asks the OS, and `lastErrorAt` whenever the app shows a user-facing error.
- Keep pacing state in local device storage (`UserDefaults` on Apple,
  `SharedPreferences` on Android). It is device-local and needs no backend
  sync.
- The pacing logic is pure and unit-tested with an injectable clock.

## 6. Settings link (optional)

An app may add a plain `Rate <App>` row in Settings that opens the store review
page directly:

- Apple: `https://apps.apple.com/app/id<appId>?action=write-review`
- Android: `https://play.google.com/store/apps/details?id=<package>`

This link is user-initiated, does not use the OS prompt quota, and uses plain
neutral wording.

## 7. The check

`vendor/factory/ratings.mjs --check` scans tracked `.swift`, `.kt` and `.java`
files outside `vendor/` and fails on:

1. Any platform review API call (`AppStore.requestReview`, `\.requestReview`,
   `SKStoreReviewController`, `ReviewManagerFactory`, `launchReviewFlow`)
   outside a prompt file.
2. Any call to deprecated `SKStoreReviewController` anywhere, including inside
   a prompt file.

A line (or the line above it) with `ratings-lint:allow <reason>` skips the
check for a documented exception.

## 8. Shared code

The pacing engine lives once in `HouseKitCore` and the StoreKit trigger in
`HouseKitUI` (`michellzappa/housekit`, tag `v0.3.0` and later;
[shared-code.md](../docs/shared-code.md)). An app at iOS 17 or later pins the
tag, adds a `RatingPrompt.swift` that holds `RatingPromptController.native(isSuppressed:)`,
and passes its own demo and UI-test flags. An app below iOS 17 keeps its own
`RatingPrompt.swift`, copied from the Septena reference. Android keeps its own
`RatingPrompt.kt` until a Kotlin home exists.

## 9. Checklist for a new store app

- [ ] Name the app's satisfaction moment(s) in the prompt file.
- [ ] Implement `RatingPrompt.swift` (or use `HouseKitCore`) and
      `RatingPrompt.kt` on Android, with the §5 pacing defaults and unit tests.
- [ ] Wire `recordSatisfaction()` at the satisfaction moment and
      `recordError()` on user-facing errors.
- [ ] Disable prompts in demo mode and UI tests.
- [ ] Vendor `vendor/factory/ratings.mjs` and run `ratings.mjs --check` in
      `verify` and CI.
- [ ] Verify no sentiment gate, no "5 stars" copy, and no gated features.

## Decisions

Defaults chosen 2026-12-19. Each is reversible with a PR here.

1. **Unfiltered native prompts only.** Follows Apple App Review Guidelines §3
   and `playbooks:growth/launch-week.md` §5.
2. **Pacing defaults (3 days, 5 events, 2 active days, 60-day cooldown, 24h
   error quiet window).** Conservative enough to avoid annoying new users while
   still firing within the first week for active cohorts.
3. **Device-local pacing state.** Syncing prompt timestamps adds backend
   schema for no user benefit; OS quotas are already per-device/per-store.
4. **Septena is the reference implementation.** Septena ships Apple and Android
   in one repo and is closest to a public 1.0 App Store launch.
