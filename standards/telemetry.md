# Telemetry and analytics: the house standard

Status: standard, 2026-12-03. Source: Headroom (`michellzappa/headroom` at
f97df6d: `telemetry/worker.js`, `telemetry/schema.sql`,
`macos/Sources/Telemetry.swift`, `docs/telemetry.md`, `docs/privacy.md`),
Starlings (`envisioning/starlings` at 6b4272517: `docs/ANALYTICS.md`,
`packages/contracts/src/analytics.ts`, `Sources/MetricKitReporter.swift`,
`migrations/0050_diagnostics.sql`, `operational-errors.ts`,
`docs/PRIVACY.md`), Septena (`septena/septena` at 848fb7ce1: ADRs 0043,
0058, 0063, `backend/src/admin/plausible.ts`; `septena/site` at 0eb790e8),
Bipe (`bipe-chat/bipe` at ac60ca6: ADRs 0032, 0098, 0199;
`bipe-shared` at 415deeb: `registries/growth-events.json`,
`product/data.json`; `bipe-api` at 3ad8107: `src/growth.ts`; `bipe-web` at
c5a5185: `src/analytics.ts`), Envisioning (`envisioning/core`:
`docs/research-loop/LOOP.md`).

Each rule names the app that does it today, in brackets: **[St]** Starlings,
**[Se]** Septena, **[B]** Bipe, **[He]** Headroom, **[En]** Envisioning,
**[G]** the games (`michellzappa/games`: EST, SEEP, DIG, ALIBI). A rule with
no tag is new.
No app is the reference for every part; each section names the best one.
"Decisions" at the end lists each default and the reason.

This standard covers what an app and its site measure about use, crashes and
performance, where the data goes, how long it stays, who reads it, and what
the privacy texts say about it. Messages that a person sends follow
[feedback.md](feedback.md). Failures that warn mz follow
[alerts.md](alerts.md).

Write rules for agents in ASD-STE100 technical English.

---

## 1. Terms

Use these words and no synonyms:

| Term | Meaning |
|---|---|
| **event** | One named thing that happened, with at most 5 properties. |
| **event registry** | The one file that lists every event name and its properties for an app. |
| **site analytics** | Page views and events from the public site. |
| **usage batch** | One aggregate report from one client for one period. |
| **server event** | An event that the backend derives from its own data. The client sends nothing for it. |
| **diagnostics** | Crash, hang and performance reports from the operating system (MetricKit on Apple platforms). |
| **rollup** | A table of counts per period with no row per person or per client. |
| **data sheet** | `docs/analytics.md`: what the app sends, what it never sends, retention, consent, readers. |

## 2. Prefer server events

- Measure from data the backend already has before you add a client event.
  Sign-ups, active accounts, retention days and feature use that writes a
  record are server events. [B] (`growth.ts`) [Se] (counts-only snapshots,
  ADR 0043)
- A server event names the person only by a pseudonym:
  `HMAC(secret, account id)`. The secret is a Worker or server secret. [B]
- A read-only database role reads the analytics columns and nothing else.
  [B] (column grants)

## 3. One event registry per app

- Every event name, client or server, is in the event registry, with its
  properties and their types. [St] (`ANALYTICS_EVENTS`) [B]
  (`growth-events.json`)
- The registry lives where the app's other registries live (factory MAP §3),
  as JSON or a typed contracts file.
- Generate from it: the endpoint's allowlist, the dashboard goal list, the
  site's event constants, and the table in the data sheet. Never keep a
  second list by hand. [B] (generated, drift check) [Se] (`CTA_GOALS` is the
  hand copy to retire)
- The endpoint refuses an event that is not in the registry. [St]
- A test refuses: an unknown name, more than 5 properties, a property that
  is free text, an email, an id or a URL. [St] (`analytics.test.ts`)

## 4. Site analytics

- Plausible, cookieless, no banner. [St] [Se] A target with a data
  residency promise uses self-hosted Umami on its own host. [B] (ADR 0098)
- The script and its events go through the site's own Worker at
  `/api/event`, so the Content Security Policy stays `'self'` and ad blockers
  do not drop the data. [St] Not a direct `plausible.io` script. [Se] is the
  exception to fix.
- Send the page name, not the full URL. Strip every query parameter except
  `utm_*` and `ref`. Strip invite codes, handles and ids from the path. [St]
  [B]
- Honour Do Not Track. [B]
- Count AI crawlers and AI referrals per day in the site's own D1, as a
  rollup. [Se] (`0005_ai_traffic.sql`)

## 5. Client usage: one weekly batch, no stable id

Use this only for what no server event can measure (a Mac app with no
backend account, local feature use).

- One usage batch per client per ISO week. No event stream. [He]
- The batch holds versions, platform, architecture, counts and rounded
  shares, and a cohort word (`new`, `returning`, `reactivated`). [He]
- No stable install id. The dedupe key is `HMAC(local secret, ISO week)`. It
  changes every week. [He] Not a fixed `install_hash`. [Se] (retired)
- The endpoint stores the country from `request.cf.country` and never the
  IP address. [He]
- The client keeps the week's batch up to date: it sends at launch, a few
  seconds after any count (one debounced send for counts that come
  together), and when the app goes to the background. The endpoint
  upserts on the week key, so a resend replaces the row. [G] A batch sent
  only at launch misses everything done after it: the games reported
  launches and nothing else for months.
- The cohort word is decided at the week's first send and stored with the
  week. Computed again on a resend, "last submitted week = this week"
  turns every new client into `returning`. [G]
- The shared client counts the launch. An app never counts it a second
  time. [G]
- The client sends every key it counted; the endpoint's allowlist is the
  only filter. A client-side filter on the shared key list dropped every
  app-specific count. [G] A key family with an open id (one key per theme)
  is allowed by a pattern in the endpoint, not a hand list. [G]
- A simulator, emulator or test run never sends. Check at compile time
  (`targetEnvironment(simulator)`), not with a launch argument: CI runs
  the unit tests inside the app and counted as most of the users. [G]
- Count the funnel, not only use: started and completed for each mode, the
  daily, the tutorial finished, and the thing you plan to sell (a theme, a
  pack) per variant. A completion rate and the paid-candidate counts are
  the two numbers a weekly report must show. [G]
- Consent: a Settings switch `Share anonymous usage`. The first run says
  what the batch holds and links the data sheet. Turning it off deletes the
  pending batch. [He]
  - A batch that follows every rule in this section may be on by default.
    [He]
  - Anything with an account link, a stable id or content is opt-in, off by
    default.
- No third-party analytics SDK in a client: no Firebase, PostHog, Sentry,
  Amplitude, TelemetryDeck. Upstream code that ships one stays switched off
  at build. [B] (Element X)

## 6. Crashes and performance

- Apple platforms: MetricKit. The client posts the payload to the app's own
  `POST /api/diagnostics`. [St]
- Android: the same first-party endpoint, from `ApplicationExitInfo`. Not
  Firebase Crashlytics.
- Diagnostics rows expire after 30 days. [St]
- Only staff read diagnostics. [St] (`/api/admin/diagnostics`)
- A row that keeps an account link (email, subject) is linked data. The
  privacy manifest (`PrivacyInfo.xcprivacy`) and the store privacy label say
  so. [St]

## 7. Storage and retention

- Data goes to the app's own Cloudflare Worker and D1, or to the target's
  own host when a residency promise applies. [He] [St] [B] Workers Analytics
  Engine is allowed when D1 rows pass about 10k accounts. [Se] (ADR 0058)
- Retention, written in the event registry and the data sheet: [B]
  - Diagnostics: 30 days. [St]
  - Raw events and usage batches: 180 days. [He]
  - Site analytics: 13 months. [B]
  - Rollups: no limit.
- A cron in `wrangler.toml` (`[triggers] crons`) runs the prune. A prune
  handler with no cron is a bug. [St] [He] is the exception to fix.
- A failed prune is a warning ([alerts.md](alerts.md) §1). [St]
  (`diagnostics.prune.failed`)

## 8. Who reads it

- Staff read it on an admin page behind Cloudflare Access or the app's staff
  gate. [Se] [B]
- Agents read it through a read-only, staff-only MCP resource or a CLI
  report. Never a write path. [G] (`node telemetry/report.mjs`: devices,
  devices that played, new and returning, started, completed and the
  completion rate per week) [St] (`starlings://operational-errors`) [B]
  (`growth report`)
- A public page of rollups is allowed, with a minimum group of 10. A smaller
  group shows as `<10`. [He] (Community Pulse, group 1 today)

## 9. Reading analytics back

A site may read its own Search Console and Plausible data to steer agent
work, for example which pages to refresh or which topics to extend. This is
the read side of §4. Source: the Envisioning research loop (`research:demand`
and `research:trending` in `envisioning/core`, `docs/research-loop/LOOP.md`,
"Demand") and Septena (`backend/src/admin/plausible.ts`).

- Use the least privilege that works. Search Console: a service account
  with the Restricted user role on the property. Plausible: a Stats API key,
  not a Sites API key. [Se] [En]
- Keys live only in the environment or in secrets of the one script or Worker
  that reads them. Never print a key, never commit it, never put it in a
  prompt or a report. [Se] [En]
- Read aggregated data only: pages, queries and counts per period. Never
  read or store personal data.
- Raw queries and visitor counts stay in tables that only the service role
  reads. [En]
- Anything public shows only relative indexes, such as a rank or a trend
  score. Never a raw count or a raw query.
- The read path has no write access to the analytics service.
- An agent that wants a site's numbers asks the one reader that holds the
  keys, never the keys. Across brands that reader is Murmur's
  `get_property_performance` (web, Search Console and store numbers per
  project, 7d and 30d). A property it does not cover gets its keys added to
  Murmur, not a second reader. [En] [Se]

## 10. Docs agree

- One data sheet per app repo: `docs/analytics.md`. It lists what is sent,
  what is never sent, retention, consent and readers. [He] (the "never sent"
  list) [St] (`ANALYTICS.md`)
- These say the same thing as the data sheet: the site privacy page, the
  LGPD or GDPR register, `PrivacyInfo.xcprivacy`, the store privacy label
  ([store.md](store.md)), and the sub-processor list (Plausible).
- A change to the event registry, the batch or the retention updates all of
  them in the same PR. The docs freshness check ([gates.md](gates.md) §5)
  covers the data sheet.
- A privacy text that says "the app sends no usage data" while the backend
  derives server events is wrong. Say what the backend counts. [B] is the
  exception to fix.

## 11. Checklist for a new app

- [ ] Server events first, pseudonymous, read-only role.
- [ ] An event registry; the allowlist, goals and doc table generated from
      it; the test in §3.
- [ ] Plausible through `/api/event`, page names, query parameters stripped.
- [ ] Client usage only as a weekly batch with a week key, if needed at all;
      resent after counts and on background, cohort fixed per week, never
      from a simulator, funnel keys (§5).
- [ ] MetricKit or `ApplicationExitInfo` to `/api/diagnostics`, 30 days.
- [ ] Prune cron in `wrangler.toml`; prune failure is a warning.
- [ ] Admin page and a read-only agent resource.
- [ ] `docs/analytics.md`; privacy page, register, privacy manifest and
      store label agree with it.
- [ ] If agents read analytics: a Restricted Search Console service account
      and a Plausible Stats API key, in env or secrets only; aggregated data;
      raw numbers in service-role tables; public pages show relative indexes
      (§9).
- [ ] A row in the target file for each rule the app does not follow yet.

## Decisions

Defaults chosen 2026-12-03. Each is reversible: change it with a PR here.

1. **Server events before client events.** Bipe measures growth with no
   client telemetry. Data the backend has is free and needs no consent text
   on the device.
2. **No third-party SDK in clients.** No app uses one today, and each one is
   a sub-processor, a privacy label line and a dependency.
3. **Plausible for sites, through our own Worker.** Starlings and Septena use
   it, and it is cookieless. The proxy keeps the CSP strict. Bipe keeps
   Umami for Brazil residency.
4. **Weekly batch with a rotating key for client usage.** Headroom's design
   counts actives with no id that follows a person.
5. **An anonymous weekly batch may be on by default.** It holds no personal
   data. Anything linkable is opt-in. mz can make every client batch opt-in
   with a PR here; Headroom then changes its default.
6. **MetricKit to our own endpoint, 30 days.** Starlings runs it; no crash
   vendor sees user devices.
7. **Retention: 30 days, 180 days, 13 months, rollups kept.** The numbers
   Starlings, Headroom and Bipe chose for each kind.
8. **Public rollups need a group of 10.** Headroom shows groups of 1. A
   group of 1 can name a person on a small app.
9. **Read analytics with the least privilege.** The research loop and
   Septena already read their own data. A Restricted Search Console user and
   a Stats-only Plausible key cannot change the property or the site list.
   Raw queries and counts stay private, so a public page cannot leak them.
10. **Keep the weekly batch fresh and test-free.** Decided 2026-12-07 from
    the games: a launch-only send, a client-side key filter and CI runs in
    the simulator left the data unreadable. A debounced resend after a
    count and a compile-time simulator check fix both at the client.
