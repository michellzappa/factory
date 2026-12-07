# Haptics: feel that carries meaning

Status: standard, 2026-12-07. Source: the Toda Palavra haptics audit of
2026-12-07. The iOS app used the old UIKit generators in four places. The
Android app played the long-press buzz for every action. The same Amém felt
light on iPhone and heavy on Android. Undo felt the same as do.

A mobile app uses haptics to say what happened: a choice moved, a mark went
on, a mark went off, a task completed, an action failed, a drag passed the
point of no return. A haptic with no meaning is noise. A meaning with two
feels is a bug. This standard gives every app one vocabulary of events, the
modern platform APIs for each event, and a check.

It applies to iPhone, iPad, Apple Watch and Android. A Mac app follows §8.
Write rules for agents in ASD-STE100 technical English.

---

## 1. Terms

| Term | Meaning |
|---|---|
| Event | A named meaning, for example `on` or `confirm`. Code plays events, never raw feels. |
| Vocabulary | The list of events in §2 and the one file per platform that maps each event to the platform API. |
| Vocabulary file | `Haptics.swift` on Apple platforms, `Haptics.kt` (or `Haptics.java`) on Android. The only file that calls a platform haptic API. |

## 2. The vocabulary

Every mobile app has a vocabulary file per platform. The file defines the
events below and maps each one to the platform API in this table. An app
uses only the events it needs. An app never adds a second name for the same
meaning.

| Event | Meaning | iOS (`SensoryFeedback`) | Android (`HapticFeedbackType`) |
|---|---|---|---|
| `tick` | A discrete choice changes: a picker step, a segment, a stepper, a snap to a detent. | `.selection` | `SegmentTick` |
| `scrub` | One step of a fast continuous scrub: an index rail, a slider with steps. | `.selection` | `SegmentFrequentTick` |
| `on` | The person adds a mark or turns something on: a like, a save, a follow, a toggle. | `.impact(flexibility: .soft, intensity: 0.8)` | `ToggleOn` |
| `off` | The person removes the mark or turns it off. | `.impact(flexibility: .solid, intensity: 0.4)` | `ToggleOff` |
| `confirm` | A task completes: sent, paid, done, a right answer. | `.success` | `Confirm` |
| `reject` | The app refuses the action, or the answer is wrong. | `.error` | `Reject` |
| `warning` | The next step destroys data, or the person hit a limit. | `.warning` | `Reject` |
| `threshold` | A drag passes the point where release commits: swipe to delete, drag to start, pull to act. | `.impact(weight: .medium)` | `GestureThresholdActivate` |

- `off` is the opposite of `on`. Undo plays the opposite event of the
  action it undoes: the undo of a removal plays `on`. Undo never repeats
  the feel of the action.
- `LongPress` on Android plays only when the app opens its own long-press
  menu. It is not an event in the vocabulary.
- The app's design-system doc holds a copy of this table with the app's
  moments in a column: which screen plays which event, and when. A tool may
  generate that column.

## 3. Modern APIs only

- **iOS, iPadOS, watchOS.** SwiftUI `.sensoryFeedback` (iOS 17, watchOS 10).
  The vocabulary file maps each event to a `SensoryFeedback` value and gives
  views one modifier to play it. An action handler with no state to watch
  plays the event through a counter that the modifier watches (a "pulse"),
  so the feel still comes from `.sensoryFeedback`.
- **UIKit code.** Only in the vocabulary file. Use the generator that takes
  the view (`UIImpactFeedbackGenerator(style:view:)`, iOS 17.5), so the
  system knows where the touch was.
- **Android, Compose.** `LocalHapticFeedback` with the types in §2 (Compose
  UI 1.8 or later). The vocabulary file gives an extension such as
  `haptics.play(Haptic.On)`.
- **Android, Views.** `View.performHapticFeedback` with
  `HapticFeedbackConstants` (`CONFIRM`, `REJECT`, `TOGGLE_ON`, `TOGGLE_OFF`,
  `SEGMENT_TICK`, `GESTURE_THRESHOLD_ACTIVATE`), only in the vocabulary file.
- **Never** call `Vibrator`, `VibratorManager` or `VibrationEffect` for UI
  feedback. They ignore the person's touch feedback setting.
- **Never** use `kSystemSoundID_Vibrate`, or `CHHapticEngine` for a UI
  event. Core Haptics is for custom patterns (a game, a meditation timer).
  It lives in the vocabulary file and plays a named event.

## 4. When to play

- Play the event when the state changes, not at touch down. A tap on a
  heart plays `on` when the heart turns on.
- Play the result, not the attempt. A send that the server refuses plays
  `reject` when the refusal arrives. A send that succeeds plays `confirm`
  when the success arrives, or at once when the app writes it locally first.
- `threshold` is the one event at a moment inside a gesture: the moment the
  drag crosses the commit point. Crossing back plays nothing.
- One gesture plays one event. Only `scrub` repeats, once per step.

## 5. When not to play

- A plain button, a link, a tab switch, a back gesture, a sheet that opens.
- Free scrolling, and paging through a feed. A feed of verses, posts or
  photos plays nothing per page. A paged choice (a picker, a stepper, a
  short onboarding stepper with dots) may play `tick`.
- A system control that already plays its own feedback: context menus,
  swipe actions, pull to refresh, wheel pickers, the system share sheet.
  Never play a second event on top.
- Something the person did not touch: an incoming message, a timer, a
  background sync, a launch.

## 6. Accessibility and settings

- A haptic is never the only signal. The visible change carries the
  meaning, and VoiceOver or TalkBack announces it.
- The APIs in §3 respect the system setting. When the person turns system
  haptics or touch feedback off, the app plays nothing. Never add a raw
  vibration that ignores it.
- Reduce Motion and "Remove animations" do not turn haptics off. The
  haptic stays when the animation goes.
- An app does not need its own haptics setting.

## 7. The same on every platform

- The same moment plays the same event on iPhone and Android, in the same
  PR ([every-platform.md](every-platform.md)).
- A difference between platforms is written down in the app's design-system
  doc with a reason. A difference that is not written down is a bug.

## 8. Mac

- A Mac plays haptics only on a Force Touch trackpad. A Mac app uses them
  only for snapping during a drag or a resize (`.alignment`,
  `.levelChange`), through its vocabulary file.
- A Mac Catalyst or iPad app on a Mac keeps its iOS vocabulary. The system
  drops what the Mac cannot play.

## 9. Gate

`node vendor/factory/haptics.mjs --check` runs in the verify command and in
CI ([gates.md](gates.md)). It reads every tracked `.swift`, `.kt` and
`.java` file. It fails on a platform haptic API outside a vocabulary file:
UIKit feedback generators, `.sensoryFeedback`, Core Haptics,
`NSHapticFeedbackManager`, `WKInterfaceDevice` play, `performHapticFeedback`,
`HapticFeedbackType`, `HapticFeedbackConstants`, `Vibrator` and
`VibrationEffect`. It prints a hint when a repo has app code and no
vocabulary file.

The gate proves that screens use named events. It cannot prove that the
right event plays at the right moment. The review and the moments column in
the design-system doc (§2) carry that part.

## 10. Checklist for a new app

- `Haptics.swift` and `Haptics.kt` define the events in §2 with the APIs
  in §3.
- Every moment in §2 that the app has plays its event: each toggle plays
  `on` and `off`, each completion plays `confirm`, each refusal plays
  `reject`, each commit drag plays `threshold`.
- The design-system doc has the vocabulary table with the app's moments.
- CI runs `haptics.mjs --check`.

## 11. Changing this standard

Change it in this repo with a pull request. Then run `tools/sync.mjs`
against each app repo and open one pull request per repo. App repos never
edit `vendor/factory/`.
