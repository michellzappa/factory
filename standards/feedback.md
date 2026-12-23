# Feedback and support: the house standard

Status: standard, 2026-12-03. Source: Starlings (`envisioning/starlings` at
6b4272517: `docs/SUPPORT.md`, `Sources/StarlingsSupport.swift`,
`web/src/help-bus.ts`, `services/control-plane/src/feedback.ts`, the
`/api/help`, `/api/support/intake` and `/api/support/app-intake` routes),
Septena (`septena/septena` at aa90e6f61: `docs/adr/0054-support-lands-in-starlings.md`,
`docs/SUPPORT_SPEC.md`, `backend/src/support/`, `SeptenaCore/Support/`;
`septena/site` at f613f212), Bipe (`bipe-chat/bipe` at ac60ca6: ADRs 0114
and 0115; `bipe-api` at 3ad8107: `src/bug-reports.ts`; `bipe-app` at
4d18e706: `ProblemReportView.swift`, `ProblemReport.kt`), Headroom
(`michellzappa/headroom` at f60c919: `CONTRIBUTING.md`, `SECURITY.md`,
`docs/appstore.md`).

Each rule names the app that does it today, in brackets: **[St]** Starlings,
**[Se]** Septena, **[B]** Bipe, **[He]** Headroom. A rule with no tag is new.
Septena is the reference implementation. "Decisions" at the end lists each
default and the reason.

This standard covers how a person sends feedback, a problem report or a
support question from inside an app or from its site, where it lands, who
answers, and how the reply and the fix get back to the person. Crash and
usage data follow [telemetry.md](telemetry.md). Questions to mz follow
[factory.md](factory.md) §2. The help center follows [site.md](site.md) §9.

Write rules for agents in ASD-STE100 technical English.

---

## 1. Terms

Use these words and no synonyms:

| Term | Meaning |
|---|---|
| **message** | One thing a person sends: a question, a problem report or feedback. |
| **sender** | The person who sends a message. |
| **support door** | The one function per client that opens the support screen. |
| **diagnostics** | Technical facts that the client adds to a message: device, OS, logs, state. Never user content. |
| **support store** | The app backend's record of every message, its files and its status. |
| **inbox** | The Starlings workspace inbox where a person reads and answers messages for one app. |
| **reply** | An answer from a person in the inbox, sent back to the sender. |
| **fix notice** | A reply that says the problem is fixed, in which version, with the changelog link. |

## 2. One support door per client

- Every client has one support door: one function that opens the support
  screen. Every entry point calls it. [St] (`StarlingsSupport.open()`,
  `openSupport`) [Se] (`SupportCenter`)
- Entry points, on every platform the app ships:
  - Settings: a `Support` row. [St] [Se] [B]
  - Mac: Help ▸ Contact Support…. [St] [Se]
  - Every error notice that a person can act on: a `Get help` button that
    opens the support door with the error's request id. [St]
  - The site: `/support`, with the same form. [Se] [St]
- One screen sends every kind of message. Do not build a second form for
  bugs and a third for ideas. A kind picker on the screen is allowed. [Se]
- Content that can be wrong (a translation, a trade word, a norm value) has
  its own entry point beside it: `Suggest a better word`, or the same for
  that content. It opens the same screen with the subject filled in. The
  message says which item it is about. [WERK]
- A beta build adds a visible `Send feedback` button that opens the same
  support door. [Se] (`BetaFeedbackButton`)
- No shake gesture. It fires by accident and nobody finds it.
- No public email address on pages or in the app. The form is the door.
  [B] (`bipe-web/AGENTS.md`) [Se]

## 3. What a message carries

Always, with no switch:

- App version and build, platform. [St] [Se] [B]
- The request id of the last failed request in the past 10 minutes. It joins
  the message to the error log. [St] [Se]

One screenshot, when the sender keeps it:

- The client captures its own window when the screen opens. The sender sees
  it, removes it or picks another before Send. [Se]
- The client never captures other apps or the whole screen.

Diagnostics, only when the sender turns them on:

- A switch on the screen, **off** by default. Beta builds turn it on and say
  so on the screen. [Se] [St] [B]
- The screen lists what the diagnostics contain before Send. [Se] [St]
- Allowed: device model, OS, locale, time zone, plan, sync state, the current
  screen name (not the URL), recent request ids, and a session log capped at
  16k characters. [Se] [St]
- Never: message, task, note or document text, names of other people,
  tokens, passwords, PINs, full URLs, captions. A client test checks the
  redaction on a sample log. [Se] [B]

## 4. Transport: the app backend first, then Starlings

- The client posts to the app's own backend:
  `POST /v1/support/messages`. [Se] [B] (`/v1/bug-reports/submit`)
- A small app does not build that backend. It uses the shared one,
  [services/support](../services/support/README.md), behind the app's own
  origin. Its messages land in the HQ workspace, under Support, with the
  app's name on each. [WERK] An app moves to its own backend and its own
  workspace when it has accounts, attachments or a team.
- The backend validates the body at the boundary (Zod on web and Workers,
  strict decoding in Swift and Kotlin), rate limits it, and writes it to the
  support store before it answers 200. [Se] [B]
  - Rate limit: 5 a minute and 30 a day per sender; a lower limit per IP
    for a sender who is not signed in. [Se]
  - Files (screenshots, logs) stay in the backend's storage. The forward
    carries a link that only staff can open. [Se] (R2) [B]
- The backend forwards each message to the Starlings app channel
  (`POST /api/support/app-intake`, HMAC signed) of the app's workspace.
  [Se] [B] [St]
- Sign, verify and validate with the shared `lib/app-intake.ts`, vendored by
  `tools/sync.mjs --lib` ([shared code](../docs/shared-code.md)). Never a
  local copy of the HMAC code.
- A forward that fails waits in a pending queue. A cron retries it every
  hour. A message is never lost because Starlings is down. [Se] The shared
  backend has no cron: a later request sends what waits.
- The site form posts to the Starlings `contact` form endpoint of the app's
  workspace, with a Turnstile check. [Se] [St]
- Retention: 365 days in the support store. A data promise in the target
  (for example LGPD) can shorten it. [Se] [B] (90 days for files)
- Messages and their files are covered by the app's data export and delete
  flows. [B]

## 5. One inbox per app

- Every message lands in one place: the inbox of the app's Starlings
  workspace. [Se] [B]
- Store feedback joins the same inbox: TestFlight feedback and crash
  comments by an hourly pull, Play reviews when the app ships on Android.
  [Se] (`testflight.ts`)
- A message has one status: `new`, `working`, `done`, `closed`. The support
  store keeps it; the inbox shows it. [Se]
- No message goes straight to a GitHub issue. A public tracker is the wrong
  place for a sender's text, and a comment on the issue never reaches the
  sender. [St] (`/api/feedback` is the exception to retire)

## 6. The reply reaches the sender

- A person answers in the inbox. The backend gets the reply
  (`POST /v1/support/replies`) and shows it in the app, in the thread of the
  message. [Se] [B] (support DM)
- When the backend knows the sender's email, it sends a notice mail with no
  reply text in it: "You have a reply in <app>." From `noreply@<app domain>`.
  [Se]
- A message from the site gets the reply by mail, with a link to the thread.
  [St]
- An agent may draft a reply. A person sends it. A reply is a commitment to
  a user.

## 7. From message to issue, and back

This is the loop that no app has today.

1. **Triage.** The factory run (factory standard §6) reads the inbox items
   in status `new` that describe a defect or a request. For each, it searches
   the tracker for an existing issue, then links the message to that issue or
   files a new one in the issue shape (factory standard §3), with the
   message id in `## Where` and no sender data in the body.
2. **Link.** The support store keeps `issue` on the message. The inbox shows
   the issue link. Several messages can link one issue; the issue counts
   them.
3. **Fix notice.** When the issue closes as completed and its changelog entry
   ships in a release ([changelog.md](changelog.md)), the backend drafts a
   fix notice for every linked message: what changed, the version, the
   changelog link. A person sends the drafts from the inbox. The message
   goes to `done`.
4. An issue closed as **not planned** drafts nothing. A person answers by
   hand if they choose.

Until the support store has the `issue` field, the factory run lists the
inbox items it turned into issues in the morning report.

## 8. Security reports

- Security reports do not use the support door. They use GitHub private
  vulnerability reporting on the app's public repo. [Se]
- `SECURITY.md` names that path and the first-reply promise: one week. [He]
- No personal email address in `SECURITY.md`.

## 9. Docs

- One support document per app repo: `docs/SUPPORT.md`. It lists the entry
  points, the diagnostics fields, the endpoint, the workspace and the
  retention. [St] (principles) [Se] (`SUPPORT_SPEC.md`)
- The store support URL is the site's `/support` page, recorded in the store
  files ([store.md](store.md)). [Se] Not a GitHub issues page. [He] is the
  exception to fix.
- `CONTRIBUTING.md` in a public repo points people who are not developers to
  `/support`.

## 10. Checklist for a new app

- [ ] A support door per client, called from Settings, the Mac Help menu and
      `Get help` on error notices.
- [ ] Version, build and last request id always; screenshot of the app's own
      window, removable; diagnostics switch off by default, with the list
      shown.
- [ ] A redaction test on a sample diagnostics log.
- [ ] `POST /v1/support/messages` with boundary validation, rate limit,
      support store, files in the backend.
- [ ] A Starlings workspace for the app, the app channel secret on the
      backend, the pending queue and hourly retry.
- [ ] `/support` on the site, posting to the Starlings `contact` form.
- [ ] Replies in the app, a notice mail from `noreply@<app domain>`.
- [ ] TestFlight feedback pulled into the inbox.
- [ ] `docs/SUPPORT.md`, store support URL, `SECURITY.md` with GitHub
      private reporting.
- [ ] A row in the target file for each rule the app does not follow yet.

## Decisions

Defaults chosen 2026-12-03. Each is reversible: change it with a PR here.

1. **Starlings is the inbox.** Septena (ADR 0054), Bipe (ADRs 0114, 0115)
   and Starlings already land there. One place to answer for every app.
2. **The app backend keeps the message first.** Septena's store-then-forward
   survives a Starlings outage and keeps files under the app's own data
   promise (Bipe's Brazil rule).
3. **Diagnostics off by default.** All three apps that send diagnostics do
   this. A sender sees what leaves the device.
4. **No messages straight to GitHub issues.** The sender never sees a reply
   there, and a public tracker leaks sender text. Starlings' call bug report
   routes into the inbox instead.
5. **No public email address.** A form carries the version and request id; a
   mail does not. Bipe and Septena already follow this.
6. **No shake gesture.** No app uses it, and it triggers by accident.
7. **A person sends every reply and fix notice.** Agents draft. A reply is a
   commitment to a user (mz's rule for drafted replies).
8. **365 days retention.** Septena's number. A target with a stricter data
   promise shortens it.
9. **One week first reply for security reports.** Headroom's promise, the
   only one in the house.
