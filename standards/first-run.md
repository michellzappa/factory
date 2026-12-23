# First run: the house standard

Status: standard, 2026-12-23. Source: WERK (`michellzappa/werk`:
`ios/WERK/Views/WelcomeView.swift`, `ui/WelcomeScreen.kt`,
`WelcomeUITests.swift`), which went through three rounds with mz in two days.
Each round removed one mistake; §5 lists them.

The first run is what a person sees between the first open and the first
useful screen. This standard covers apps with no account. Sign-in follows
the app's own identity docs. A paywall is not part of the first run.

Write rules for agents in ASD-STE100 technical English.

---

## 1. The first page says what the app is

- The first page names the app and says in one sentence what it is for. It
  asks nothing.
- Do not open with a setting. A person who does not know the app yet cannot
  answer a question about it.
- Show the app at work: small worked examples with a title, an input and a
  result. A person swipes between them. The edge of the next card shows that
  there is more. The cards never move by themselves.
- The examples come from the app's own code and data, not from a picture or
  typed numbers. A formula change then changes the example.
- Never show a set of icons without words. An icon that the person has not
  learned says nothing.

## 2. A question sets something up

- Ask only what changes something the person sees on the next screen.
- Every question has an answer selected: the best guess from the region, the
  language or the device. `Continue` is always possible.
- A choice counts at once. There is no save step at the end.
- Show the effect of the answer on the page: the unit question shows one
  length that changes with the unit.
- Skip is always there and keeps the selected answers.
- Every answer can be changed in Settings.
- Do not ask for a permission, a rating, an email address or a purchase.
  Ask for a permission at the moment a feature needs it.

## 3. Fit

- Every page works in every language the app ships, at the largest text
  size, and on the smallest phone. At accessibility sizes, drop the drawing
  and keep the words and the buttons.
- Every client of the app has the same pages in the same order
  ([every-platform.md](every-platform.md)). A web client that a person finds
  through search has no first run: the page they came for is the first page.

## 4. Done, and seen again

- One stored flag says that the first run is done. Before launch, rename the
  flag when the pages change, so that testers see them again. After launch,
  never show the first run again to a person who finished it.
- A launch argument shows the first run in a UI test. Other UI tests start
  after it.
- Count two events when the app counts usage: first run shown, first run
  done ([telemetry.md](telemetry.md) §3).

## 5. What went wrong first

| Version | What mz said | Rule |
|---|---|---|
| Opened with the unit question | The first page must say welcome to what | §1, name and purpose first |
| A wall of the app's icons as decoration | Confusing, not clear what it is | §1, no icons without words |
| One fixed example | Let me swipe between a few | §1, several worked examples |

## 6. Checklist for a new app

- [ ] The first page has the name, one sentence and worked examples.
- [ ] Each question has an answer selected and changes the next screen.
- [ ] No permission, rating, email address or purchase is asked.
- [ ] The longest language and the largest text were looked at.
- [ ] The same pages on every client.
