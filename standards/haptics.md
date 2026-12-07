# Haptics: feel that carries meaning

Status: standard, 2026-12-07. Source: Bipe ADR 0134 (the haptics language,
`bipe-shared/registries/haptics.json`, `bipe/docs/design/haptics.md`), and
the Toda Palavra audit of 2026-12-07. Before ADR 0134, Bipe played `.heavy`
for a reaction, a swipe and a menu alike. Before the audit, Toda Palavra
played the Android long-press buzz for every action, Amém felt light on
iPhone and heavy on Android, and undo felt the same as do.

A mobile app uses haptics to say what happened: a choice changed, a mark
went on or off, a drag passed the point of no return, a task finished well,
an action failed. A haptic with no meaning is noise. One meaning with two
feels is a bug. This standard gives every app one house vocabulary of
haptics, the modern platform APIs for each one, the rules, and a check.

It applies to iPhone, iPad, Apple Watch and Android. A Mac app follows §8.
Write rules for agents in ASD-STE100 technical English.

---

## 1. Terms

| Term | Meaning |
|---|---|
| Haptic | A name for a meaning, for example `on` or `success`. Code plays haptics by name, never a raw feel. |
| Vocabulary | The house list in §2, and in each app the code that maps each name to the platform API. |
| Vocabulary file | A source file with `Haptic` in its name (`Haptics.swift`, `Haptics.kt`, `BipeHapticsPlayer.swift`). Only a vocabulary file calls a platform haptic API. |

## 2. The house vocabulary

Every mobile app plays haptics from this list, by these names. An app uses
only the haptics it needs. An app never adds a second name for one meaning.
A new name is a change to this standard.

| Haptic | Meaning | iOS | Android (Compose type; View constant) |
|---|---|---|---|
| `tick` | A choice changed: a tab in a picker, a segment, a stepper, an emoji picked, a poll answer. | `.selection` | `SegmentTick`; `SEGMENT_TICK` (34), `CLOCK_TICK` |
| `scrub` | One step of a fast continuous scrub: an index rail, a slider with steps. | `.selection` | `SegmentFrequentTick`; `SEGMENT_FREQUENT_TICK` (34), `CLOCK_TICK` |
| `on` | The person adds a mark or turns something on: a like, a reaction, a save, a follow. | `.impact(flexibility: .soft, intensity: 0.8)` | `ToggleOn`; `TOGGLE_ON` (34), `VIRTUAL_KEY` |
| `off` | The person removes the mark or turns it off. | `.impact(flexibility: .solid, intensity: 0.4)` | `ToggleOff`; `TOGGLE_OFF` (34), `CLOCK_TICK` |
| `tap` | A press did a real thing at once: a message sent, text copied, a jump to the newest item. | `.impact(weight: .light)` | `VirtualKey`; `VIRTUAL_KEY` |
| `threshold` | A drag crossed the point where letting go acts: swipe to reply, swipe to delete, drag to start. | `.impact(weight: .medium)` | `GestureThresholdActivate`; `GESTURE_THRESHOLD_ACTIVATE` (34), `CONTEXT_CLICK` |
| `release` | The same drag went back under that point: letting go now does nothing. | `.impact(flexibility: .soft, intensity: 0.6)` | none in Compose (play the View constant through `LocalView`); `GESTURE_THRESHOLD_DEACTIVATE` (34), `CLOCK_TICK` |
| `hold` | A long press took hold, in the app's own long-press handling: a message menu, a voice recording. | `.impact(weight: .heavy)` | `LongPress`; `LONG_PRESS` |
| `success` | Something the person did or waited for finished well: a PIN set, a plan day done, a right answer, a purchase. | `.success` | `Confirm`; `CONFIRM` (30), `CONTEXT_CLICK` |
| `warning` | The app asks the person to stop and look, in a flow the person started: data will be lost, a risk was found. | `.warning` | `Reject`; `LONG_PRESS` |
| `error` | An action the person took failed at once: a wrong PIN, a wrong answer, a refused send. | `.error` | `Reject`; `REJECT` (30), `LONG_PRESS` |

- `off` is the opposite of `on`. Undo plays the opposite of the action it
  undoes: the undo of a removal plays `on`. Undo never repeats the feel of
  the action.
- A toggle mark (a like, a reaction, a save) plays `on` and `off`, not
  `tick`. `tick` is for a choice among options.
- `success`, `warning` and `error` are rare. A sent message is a `tap`,
  not a `success`.
- Android `LongPress` plays only for `hold`.
- The app's design-system doc holds this table with a column of the app's
  moments: which screen plays which haptic, and when. An app with a shared
  registry (Bipe `registries/haptics.json`, its `uses` list) generates that
  column and the platform code from the registry.

## 3. Modern APIs only

- **SwiftUI (iOS 17, watchOS 10).** `.sensoryFeedback`. The vocabulary
  file maps each haptic to a `SensoryFeedback` value and gives views one
  modifier. An action handler with no state to watch fires a counter that
  the modifier watches (a "pulse").
- **UIKit.** `UIFeedbackGenerator` subclasses, only in the vocabulary file
  (a player such as `BipeHaptics.play(.tick)`). Use the initializer that
  takes the view (`UIImpactFeedbackGenerator(style:view:)`, iOS 17.5), so
  the system knows where the touch was. Call `prepare()` when a gesture
  starts, so the first haptic has no lag.
- **Compose.** `LocalHapticFeedback` with the Compose types in §2 (Compose
  UI 1.8 or later). The vocabulary file gives one call, such as
  `haptics.play(Haptic.On)`.
- **Android Views.** `View.performHapticFeedback` with the constants in §2,
  best first: the vocabulary file plays the first constant that the device
  API level supports.
- **Never** call `Vibrator`, `VibratorManager` or `VibrationEffect` for UI
  feedback. They ignore the person's touch feedback setting.
- **Never** use `kSystemSoundID_Vibrate`. Use `CHHapticEngine` only for a
  custom pattern (a game, a timer), in the vocabulary file, under a name.

## 4. When to play

- A haptic answers the person's hand. It confirms a gesture or a result
  that the person caused.
- Play the haptic when the state changes, not at touch down. A tap on a
  heart plays `on` when the heart turns on.
- Play the result, not the attempt. A send that the server refuses plays
  `error` when the refusal arrives.
- A drag plays `threshold` when it crosses the point and `release` when it
  goes back. It plays nothing when the finger lifts: the action itself is
  the answer.
- One state change plays one haptic. Only `scrub` repeats, once per step.

## 5. When not to play

- Navigation: a plain button that opens something, a link, a tab bar
  switch, going back, a sheet.
- Scrolling, and paging through a feed. A feed of verses, posts or photos
  plays nothing per page.
- A system control that plays its own haptic: context menus, system
  toggles and pickers, swipe actions, pull to refresh, the share sheet,
  system dialogs. Never play a second haptic on top.
- Incoming things: a new message, a call, a background sync, a timer, a
  launch. The system notification plays the haptic for those.

## 6. Accessibility and settings

- A haptic is never the only signal. The visible change carries the
  meaning, and VoiceOver or TalkBack announces it.
- The system setting is the only switch. The APIs in §3 play nothing when
  the person turns System Haptics or touch feedback off. An app adds no
  haptics setting of its own.
- Reduce Motion and "Remove animations" do not turn haptics off. The
  haptic stays when the animation goes.

## 7. The same on every platform

- The same moment plays the same haptic on iPhone and Android, in the same
  PR ([every-platform.md](every-platform.md)).
- Where a platform has no match (Android has no warning primitive), the
  vocabulary file maps to the nearest one, and the design-system doc lists
  the difference. A difference that is not written down is a bug.

## 8. Mac

- A Mac plays haptics only on a Force Touch trackpad. A Mac app uses them
  only for snapping during a drag or a resize (`.alignment`,
  `.levelChange`), through its vocabulary file.
- An iPad app on a Mac keeps its iOS vocabulary. The system drops what the
  Mac cannot play.

## 9. Gate

`node vendor/factory/haptics.mjs --check` runs in the verify command and in
CI ([gates.md](gates.md)). It reads every tracked `.swift`, `.kt` and
`.java` file. It fails on a platform haptic API outside a vocabulary file:
UIKit feedback generators, `.sensoryFeedback`, Core Haptics,
`NSHapticFeedbackManager`, `WKInterfaceDevice` play,
`performHapticFeedback`, `HapticFeedbackType`, `HapticFeedbackConstants`,
`Vibrator` and `VibrationEffect`. It prints a hint when a repo has app code
and no vocabulary file.

A ring is not UI feedback. An incoming call that rings in the app may
vibrate with `Vibrator` or `kSystemSoundID_Vibrate`. Put a comment
`haptics-lint:allow <reason>` on that line or on the line above. An allow
without a reason does not count. Use it only for a ring or an alarm.

The gate proves that screens play haptics by name. It cannot prove that
the right haptic plays at the right moment. The review and the moments
column in the design-system doc (§2) carry that part.

## 10. Checklist for a new app

- A vocabulary file per platform maps the names in §2 with the APIs in §3.
- Every moment in §2 that the app has plays its haptic: each toggle mark
  plays `on` and `off`, each commit drag plays `threshold` and `release`,
  each completion plays `success`, each failure plays `error`.
- The design-system doc has the table with the app's moments.
- CI runs `haptics.mjs --check`.

## 11. Changing this standard

Change it in this repo with a pull request. Then run `tools/sync.mjs`
against each app repo and open one pull request per repo. App repos never
edit `vendor/factory/`.
