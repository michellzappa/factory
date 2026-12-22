# Privacy and legal: the house standard

Status: standard, 2026-12-03. Source: Starlings (`envisioning/starlings` at
6b4272517: `docs/PRIVACY.md`, `docs/DATA_REQUESTS.md`,
`docs/WORKSPACE_EXIT.md`, `web/marketing/src/PrivacyPage.tsx`,
`Config/Privacy/*/PrivacyInfo.xcprivacy`), Septena (`septena/septena`:
`docs/DATA_EXPORT_SPEC.md`, `DELETE /v1/account`; `septena/site`:
`app/privacy/page.tsx`, `app/terms/page.tsx`, `lib/rules.ts`,
`scripts/check-copy.mjs`), Bipe (`bipe-chat/bipe-shared`:
`product/data.json` (ADR 0090), `registries/legal.json`,
`tools/gen-product-doc.mjs`, `tools/check-appstore.mjs`; `bipe-api`:
`src/deletion.ts`, `src/export.ts`; `bipe-web`: `src/legal/*.md`; ADRs 0113,
0140, 0302), Headroom (`docs/privacy.md`, `docs/appstore.md`),
michellzappa.com (`app/centaur/apps/[id]/privacy`), Toda Palavra
(`site/app/privacidade/page.tsx`).

Each rule names the app that does it today, in brackets: **[St]** Starlings,
**[Se]** Septena, **[B]** Bipe, **[He]** Headroom, **[TP]** Toda Palavra. A
rule with no tag is new. "Decisions" at the end lists each default and the
reason.

This standard covers the record of what personal data an app holds, the
privacy policy and terms, account deletion and export, data requests, and
the store privacy answers. What the app measures follows
[telemetry.md](telemetry.md); support messages follow
[feedback.md](feedback.md); backups follow [operations.md](operations.md).

This standard is not legal advice. No text here had a legal review.

Write rules for agents in ASD-STE100 technical English.

---

## 1. Terms

| Term | Meaning |
|---|---|
| **register** | `registry/data.json`: one item per kind of personal data the app holds. The record of processing. |
| **controller** | The legal entity that decides why the data is processed. Named on every privacy page. |
| **policy** | The public privacy page. |
| **terms** | The public terms of use page. |
| **legal version** | `YYYY-MM-DD` of the terms that a person accepted. |
| **data request** | A person asks to see, export, correct or delete their data. |
| **store answers** | The App Store privacy label, the Play data safety form, and `PrivacyInfo.xcprivacy`. |

## 2. The register is the source

- Every app that holds personal data has a register in the app repo. [B]
  (`product/data.json`)
- One item per kind of data: `id`, what (per locale), why, legal basis id,
  places (each with its region), retention, sub-processors, and the store
  answer rows it maps to. [B]
- A change that adds a table, a store, a service or a sub-processor that holds
  personal data adds or changes its register item in the same PR. [B] [St]
- A validator checks the register and fails closed. [B]
  (`gen-product-doc.mjs`)
- Generate from the register: the data page on the site (`/data`), the
  sub-processor table, every retention number on the policy, and the store
  answers file. [B] (`/lgpd/`) [Se] (retention from `rules.json`)
- A client app with no backend and no personal data has a register with zero
  items and says so on its policy.

## 3. Policy and terms

- The policy and the terms are pages on the app's site: `/privacy` and
  `/terms` (or the locale's words). [St] [Se] [B] A client app with no site
  uses the stable `centaur-labs.io/apps/<id>/privacy` route. Never a GitHub
  blob URL or a `workers.dev` address. [He] [TP] are the exceptions to fix.
- The prose is written by hand. Numbers, sub-processors and places come from
  the register. A typed retention number fails the copy check. [Se]
  (`check-copy` rule `plan-number`)
- Each page names the controller, its address and its registry code, and the
  privacy contact. [St] [Se]
- Each page says the minimum age: 13 by default, higher when the product
  needs it. [Se] [St] (16)
- Each page has one `updated` date. It changes only when the meaning
  changes, in the same PR as the change. [St] [Se] [B]
- A translated page says which language governs. [Se] (`legal-notice.tsx`)
- `docs/privacy.md` is the engineering contract behind the pages, with
  `owns:` frontmatter so the docs freshness check ([gates.md](gates.md) §5)
  flags it when owned code changes. [St]

## 4. Terms acceptance

- An app with accounts records which legal version a person accepted. [B]
  (`legal.json`, `terms_acceptances`, ADR 0113)
- A change of meaning in the terms bumps the legal version. The API refuses
  a stale version, and the app shows a re-accept screen. [B]
- A wording fix that keeps the meaning keeps the version.

## 5. Account deletion and export

Every app with accounts, on every platform it ships:

- **Delete:** Settings ▸ Account ▸ Delete account. [Se] [B] The App Store
  requires it.
  - `DELETE /v1/account` deletes at once [Se], or `POST /v1/me/deletion`
    starts a cooldown that any device can cancel [B] (ADR 0140, 72 hours).
    Choose the cooldown when a deleted account cannot be restored and the
    person may act by mistake.
  - Deletion runs in logged steps and covers every store in the register,
    backups by expiry. [B] (`deletion.ts`, `deletion-log.ts`)
  - What stays after deletion (fraud markers, legal records) is a register
    item with its own retention. [B] [Se] (trial marker)
- **Export:** `GET /v1/me/export` returns a JSON envelope with
  `<app>_export_version`, plus Markdown or CSV where people read it. [Se]
  (`DATA_EXPORT_SPEC.md`) [B] (`export.ts`) The app offers it in Settings ▸
  Account.
- A workspace or team product also has a whole-workspace exit with an undo
  window. [St] (`WORKSPACE_EXIT.md`, 30 days)

## 6. Data requests

- One privacy contact per brand: a role address `privacy@<domain>`, routed to
  the brand's Starlings inbox ([feedback.md](feedback.md) §5). Never a
  personal address. This is the one public address the feedback standard
  allows.
- `docs/data-requests.md` is the operator procedure: request id
  `dr-YYYYMMDD-n`, how to confirm the person, which route or script does each
  step, the receipt mail. [St] (`DATA_REQUESTS.md`)
- Promise and keep: a reply within 3 working days, done within 15 days.
- A data request never goes to a GitHub issue. Record it in the inbox thread.

## 7. Store answers as files

- The store answers live in the app's store listing file
  ([store.md](store.md)): `## App Privacy` and `## Data Safety`, each row
  mapped to register items. [B] (`appstore.md`)
- Each Apple target has a `PrivacyInfo.xcprivacy`. Its collected data types
  match the register. [St] [He] has none; [Se] declares none while the backend
  stores email, tasks and attachments.
- A check compares the register with `## App Privacy`, `## Data Safety` and
  every `PrivacyInfo.xcprivacy`, and fails on a difference. [B]
  (`check-appstore.mjs`, App Privacy only)
- A person types the answers into App Store Connect and Play Console from the
  file. The file is the record.

## 8. Controller per brand

| Brand | Controller |
|---|---|
| Starlings | Envisioning OÜ |
| Septena, Headroom, Toda Palavra, client apps | Centaur Labs OÜ |
| Bipe | Centaur Labs OÜ until the ADR 0302 entities are founded (mz, 2026-12-03). |

A new app names its controller in its target file before its first release.

Controller details, the one source every privacy page copies (public data
from the Estonian e-Business Register, checked 2026-12-22):

| Controller | Registry code | Address |
|---|---|---|
| Centaur Labs OÜ | [16272218](https://ariregister.rik.ee/eng/company/16272218) | Sepapaja tn 6, 15551 Tallinn, Estonia |
| Envisioning OÜ | to add | to add |

An app never types these into its own repo by hand from memory: it copies
this row, and a change here is a change in every app's privacy page.

## 9. Checklist for a new app

- [ ] `registry/data.json` with a validator; the data page, the
      sub-processor table and retention numbers generated from it.
- [ ] `/privacy` and `/terms` with controller, contact, minimum age, one
      `updated` date; the copy check blocks typed numbers.
- [ ] `docs/privacy.md` with `owns:`; `docs/data-requests.md`.
- [ ] `privacy@<domain>` routed to the Starlings inbox.
- [ ] With accounts: delete and export in Settings ▸ Account on every
      platform; legal version and re-accept.
- [ ] `## App Privacy`, `## Data Safety` and `PrivacyInfo.xcprivacy` match the
      register, checked in CI.
- [ ] A row in the target file for each rule the app does not follow yet.

## Decisions

Defaults chosen 2026-12-03. Each is reversible: change it with a PR here.

1. **Bipe's register is the model.** It is the only register that a check
   keeps in step with code, store answers and the public page.
2. **Prose by hand, numbers generated.** Septena's copy check shows that the
   numbers drift first; legal prose needs a person.
3. **A role address per brand for privacy.** Data protection law expects a
   contact, and a personal address leaks and does not scale. It reaches the
   same inbox as support.
4. **3 working days to reply, 15 days to finish.** 15 days is the LGPD
   limit (art. 19) and inside the GDPR month. No app promised a time before.
5. **Minimum age 13.** Septena's and the App Store default. A product can
   set a higher age.
6. **Store answers as files with a check.** The labels drifted in two apps
   (Septena empty manifest, Headroom none).
