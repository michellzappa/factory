# Distribution: the house standard

Status: standard, 2026-12-13. Source: portfolio distribution review of
2026-12-13, [aeo.md](aeo.md), [store.md](store.md), [site.md](site.md),
[minis.md](minis.md), the repeatable skill `claude-home/skills/keyword-study`,
and the private playbooks in `michellzappa/playbooks`
(`playbooks:growth/keyword-study`, `playbooks:growth/search-the-first-30-pages`,
`playbooks:growth/app-growth-to-first-5k-mrr`,
`playbooks:growth/answer-engine-visibility`).

This standard covers how the house allocates distribution work across its
portfolio so that agents spend tokens on compounding, faceless channels without
requiring ongoing founder social media. Do not copy private playbook text here.

Write rules for agents in ASD-STE100 technical English.

---

## 1. Terms

Use these words and no synonyms:

| Term | Meaning |
|---|---|
| **commercial app** | An app with an ownable name, a broad addressable market, and a revenue model. |
| **halo app** | A craft, local-host, art, or single-niche app with no revenue model or a narrow market. |
| **buying page** | A site page aimed at a buyer who is choosing a tool (`<competitor> alternative`, `<a> vs <b>`, or a programmatic utility or reference page). |
| **web tool** | A working, zero-login browser version of one app job on the marketing site that links into the native app. |
| **incumbent audit** | A live check of the top App Store results for a keyword (rating count, rating average, and last update year) using `tools/aso-audit.mjs`. |
| **catalog shelf** | A static, zero-tracking "More apps" list in `HouseKitUI` fed by `michellzappa.com/apps`. |

## 2. Portfolio split

- Direct growth work (buying pages, `openaeo` cycles, multi-locale store
  rollouts, paywall audits, and paid acquisition tests) goes to **commercial
  apps** only. Today those are Septena (global), Toda Palavra (BR primary, PT
  secondary), Bipe (BR only), and Envisioning / Starlings (global B2B).
- **Halo apps** (Headroom, Cargo, Dry, Mac helpers, and games) do not receive
  growth spend or paid tests. They stay in the `client` or `light` tier and
  link back to commercial apps through the catalog shelf.
- Never start a new app category from a public "low-competition keyword" list
  without running an incumbent audit first. Public lists attract clone waves
  and often hide entrenched incumbents or free manufacturer tools.

## 3. Search and answer-engine funnel

- Every commercial app ships the [site.md](site.md) and [aeo.md](aeo.md) floor
  first: `/ai`, `llms.txt`, `llms-full.txt`, Markdown twins, `ai-traffic.ts`,
  and `site-check.mjs`.
- Build **buying pages** before general blog posts. Target 10 to 30 high-intent
  queries (`<competitor> alternative`, `<a> vs <b>`, category without
  subscription, or programmatic reference pages such as words or templates).
- Where an app's core job can run in the browser with no account, ship one
  **web tool** on the Cloudflare marketing site (extending
  [minis.md](minis.md)). The web tool solves one real user job on the page and
  links to the native app for offline use, sync, or export.
- Run the baseline `openaeo` audit ([aeo.md](aeo.md) §4) and route missing
  roundups and threads to the gap list and Murmur reply queue. A human approves
  every public post.

## 4. App Store keyword and locale discipline

- Never pick App Store keywords from a third-party difficulty score alone. Run
  `node tools/aso-audit.mjs` against the live App Store for each target country.
- Classify each keyword from live top-3 incumbents:
  - `open`: highest top-3 rating count is under 100.
  - `winnable`: highest top-3 rating count is under 500, or the #1 app has not
    updated in 2+ years with a rating under 4.2, or the top-3 average rating is
    under 4.0.
  - `crowded`: strong, actively maintained incumbents hold the top 3.
- Prioritize `open` and `winnable` keywords in `store/listing.md`
  ([store.md](store.md)).
- Ship localized `store/listing.md` metadata and framed screenshot panels for
  every commercial app's secondary markets (`pt-BR`, `pt-PT`, `es-MX`, `de-DE`,
  `fr-FR`, `nl-NL`, `ja` as relevant) in one pass. Research local search terms
  per storefront (including English terms searched in non-English markets)
  rather than translating literally. Non-US locales carry less competition and
  zero extra founder time.

## 5. Conversion gate before paid traffic

- Do not spend money on Apple Search Ads or other paid channels until the app
  passes a conversion check:
  1. First value (the core action) appears in under 10 seconds from cold launch.
  2. The paywall states the annual plan, trial terms, and core benefit clearly,
     and late-funnel paywalls stay active after day 0 (do not gate only
     onboarding).
  3. Onboarding records attribution (`found_agent`, `found_prompt` per
     [aeo.md](aeo.md) §3).
  4. The three product-email streams are live where the app has accounts:
     onboarding/activation, product-triggered notifications, and periodic
     recaps (`playbooks:growth/lifecycle-email`).
- Run paid validation as a bounded exact-match Apple Search Ads test ($50 to
  $100) on `open` or `winnable` commercial keywords. Scale only when trial-to-paid
  math covers acquisition cost.

## 6. Cross-portfolio catalog shelf

- Apple apps that pin `HouseKit` expose one quiet, zero-tracking **catalog
  shelf** in Settings, read from a single static manifest on
  `michellzappa.com/apps`.
- The shelf shows the house's commercial apps first and never shows ads,
  popups, or third-party tracking links.

## 7. Checklist for a commercial app

- [ ] App is classified as `commercial` or `halo` in its target playbook or
      house docs.
- [ ] Live site passes `site-check.mjs` and serves `/ai`, `llms.txt`, and
      Markdown twins ([aeo.md](aeo.md)).
- [ ] At least 10 buying pages (comparisons, alternatives, or programmatic
      reference pages) are live and linked in `sitemap.xml`.
- [ ] One interactive mini or free web tool is live on the marketing site.
- [ ] `node tools/aso-audit.mjs` has been run for primary and secondary
      countries, and `store/listing.md` targets `open` or `winnable` keywords.
- [ ] `store/listing.md` and panels are localized for target secondary locales.
- [ ] Conversion gate (under-10s first value, paywall clarity, attribution) is
      verified before any paid test.
- [ ] `HouseKit` catalog shelf links the app from sibling house apps.

## Decisions

Defaults chosen 2026-12-13. Each is reversible: change it with a PR here.

1. **Concentrate tokens on commercial apps, not new categories.** Spinning up
   new single-purpose utilities from public keyword lists invites AI-clone
   competition and cold-start distribution tax. Compounding existing commercial
   apps beats starting from zero.
2. **Verify App Store competition live via Apple's iTunes Search API.**
   Third-party ASO difficulty scores frequently mark entrenched 30,000-rating
   categories as low difficulty. `tools/aso-audit.mjs` checks live top-5
   incumbents with zero dependencies and no API keys.
3. **Faceless channels first.** The founder represents Envisioning and Septena;
   the rest of the portfolio relies on buying pages, web tools, AEO,
   multi-locale ASO, artifact links, and the `HouseKit` catalog shelf.
