# Marketing site: the house standard

Status: standard, 2026-12-01. Source: Septena (`septena/site` at 4f543786:
`scripts/check-*.mjs`, `md-twins.mjs`, `og-cards.mjs`, `worker/index.js`,
`.github/workflows/site.yml`, `agent-access.yml`, `registry-watch.yml`),
Bipe (`bipe-chat/bipe-web` at c5a5185: `scripts/build.mjs`, `og.mjs`,
`deploy.sh`), Starlings (`envisioning/starlings` at 9fea90e13:
`web/marketing/prerender.mjs`, `web/agent-surface.ts`, `services/marketing`,
`scripts/deploy-fleet.mjs`), Headroom (`michellzappa/headroom` at f60c919:
GitHub Pages in `docs/`).

Each rule names the app that does it today, in brackets: **[Se]** Septena,
**[B]** Bipe, **[St]** Starlings. A rule with no tag is new. Septena's site
is the reference implementation. "Decisions" at the end lists each default
and the reason.

This standard covers how an app's public site is built, hosted, fed and
checked, and how agents read it. The interactive mockups on the site follow
[minis.md](minis.md). The changelog page follows
[changelog.md](changelog.md) §5. A red check that reaches mz follows
[alerts.md](alerts.md).

Write rules for agents in ASD-STE100 technical English.

---

## 1. Terms

Use these words and no synonyms:

| Term | Meaning |
|---|---|
| **site** | The app's public marketing site: pages, help, changelog, agent files. Not the web app. |
| **app repo** | The repo that holds the app's registries, changelog and capability ledger. |
| **site tree** | The one registry of the site's pages. The sitemap, the navigation, the breadcrumbs and `llms.txt` read it. |
| **twin** | The Markdown version of one page, at the page address plus `.md`. |
| **agent index** | `/llms.txt` (links) and `/llms-full.txt` (full text). |
| **share card** | The 1200x630 image that a link preview shows (`og:image`). |
| **build check** | A check that runs on the build output, before deploy. |
| **live check** | A check that requests the production site over the internet, after deploy and on a schedule. |

## 2. Every app has one site

- Every app that ships to the public has one site on its own domain. [Se] [B] [St]
- The site is a folder or a repo of its own. Name the place in the target
  file. [Se] (`septena/site`) [B] (`bipe-web`) [St] (`web/marketing`)
- The site is not the web app. It loads no account and writes no record,
  except form endpoints (signup, contact). [Se] [St]

## 3. Static build

- The build writes every page as HTML. The page content is in the initial
  HTML, inside `<main>`. A page that needs JavaScript to show its text is a
  bug. [Se] (Next `output: "export"`) [B] [St] (Vite plus a prerender
  script)
- No server renders a page per request. A Worker in front of the files may
  only: negotiate the twin (§7), set headers, redirect, and answer form
  endpoints. [Se] (`worker/index.js`) [St] (`services/marketing`)
- For a new site: Next.js App Router with static export, pnpm, TypeScript.
  An existing Vite site with a prerender script stays. [Se]
- Check scripts use Node built-ins only. [Se]
- **Wide-display layout and pointer hover.** Never lock desktop or tablet
  screens (`>= 900px`) to a narrow phone column. Put controls beside live
  output on tool pages, use multi-column grids on index and glossary pages,
  and cap long prose at ~65 characters per line. Guard pointer hover states
  with `@media (hover: hover)` so touch screens never stick. [WERK]

## 4. Hosting on Cloudflare

- The site runs as a Cloudflare Worker with static assets (`assets.directory`
  set to the build output). Not Cloudflare Pages, not GitHub Pages, not
  Vercel. [Se] [St]
- Routes are custom domains in `wrangler.jsonc`. The canonical host is one
  name; `www` and `http` redirect to it with 301. [Se]
- Set `workers_dev: false`. [Se]
- Pin the wrangler version in CI. [Se] (`wrangler@4.164.0`)
- Agent and search traffic is never challenged. No bot challenge or
  Cloudflare "Block AI bots" rule on pages, twins or the agent index. The
  live check fails on a `cf-mitigated` header. [Se]
- A product promise about where data lives can overrule Cloudflare. The
  target file names the promise and the host. [B] (Brazil node)

## 5. Content comes from the app repo at build

- The build reads the app repo: registries (features, plans, prices, rules,
  code map, l10n), the changelog, and the capability ledger for help. CI
  checks out the app repo at `main` next to the site. [Se] [B] [St] (one
  repo)
- No app checkout, no build. The build fails when it cannot read the app
  repo. It never builds from an old committed copy without saying so. [Se]
  (`scripts/lib/app-dir.mjs`) [B] (`deploy.sh` stops on an empty changelog)
- A committed copy of app data is allowed only when a sync script writes it
  and `--check` compares it with the app's `main`. CI commits the new copy
  only after the build passed. [Se] (`sync-registry.mjs`)
- No hand-typed fact that a registry owns: price, plan limit, trial length,
  device or agent count. The copy check fails on it (§8). [Se]
- A change on the app's `main` rebuilds the site. Use both: a dispatch from
  the app repo, and a scheduled watch that compares the copy with the app.
  The watch runs at most every 2 hours (billing). [Se] (`registry-watch.yml`)
  [B] (`auto-deploy.sh` every 30 minutes on the mini)
- A site page that needs app data that is not on the app's `main` yet waits
  for the app merge. Never push it to the site's `main` first. [Se]

## 6. Discovery: sitemap, robots, structured data, share cards, bio links

### 6.1 Sitemap and navigation

- `sitemap.xml` comes from the site tree. Never a hand list. [Se] (`lib/site-tree.ts`)
- `<lastmod>` is the page's content day, at midnight UTC. Never the build
  time. Leave it out when the page has no content day. [Se] (`check-sitemap`)
- Every exported page is in the sitemap or carries `noindex`. Never both,
  never neither. [Se] (`check-site-nav`)
- Every sitemap page has a `canonical` link to its own address. [B] [Se]
- Every sitemap page can be reached by links from the home page. A sitemap
  entry alone is not enough. [Se] [B]
- Every page below the top level has a breadcrumb. [Se]

### 6.2 robots.txt

- `robots.txt` names the sitemap URL and the agent index URL. [Se] [B]
- It does not disallow a sitemap page, its twin or the agent index for any
  agent. Disallow only noindex areas (captures, API, invite links). [Se]

### 6.3 Structured data

- Pages carry JSON-LD: `Organization` and `SoftwareApplication` (with
  `offers`) on the home page, `BreadcrumbList` below the top level,
  `FAQPage` on FAQ pages, `BlogPosting` on posts. [Se] [St] [B]
- A build check parses every JSON-LD block and fails on a missing required
  field. [Se] (`check-structured-data`)

### 6.4 Share cards

- Every page gets its own share card at build, from the page's own title
  and description. A new page gets its card with no extra work. [Se]
  (`og-cards.mjs`) [B] (`og.mjs`) [St] (`og/card.tsx`)
- 1200x630 JPEG, quality about 82, under 300 KB (the WhatsApp preview
  limit). [Se] [B]
- No truncated text. The title steps down in size until it fits; a title
  that does not fit at the smallest size stops the build. [Se]
- Each page sets `og:title`, `og:description`, `og:url`, `og:image` with
  width, height and alt, and `twitter:card`. [Se] [B]

### 6.5 Install link and bio links (`/get`)

- When an app ships installs, serve one install link at `/get` on the app's
  own domain. `/get` is a redirect by user agent: it sends each visitor to
  the install for their device (store, beta, direct download), or to web
  signup when the device has no app. Every "get the app" link, mail and bio
  uses it. [Se] (`worker/index.js`, `lib/install-links.ts`)
- Serve one page to choose another device at `/download`. Each choice links
  straight to its install. [Se]
- Do not use a third-party link service such as Linktree. It adds a hop in
  mobile in-app browsers and splits analytics.
- Omit `target="_blank"` on store links, so mobile in-app browsers hand off
  to the store.
- Single-link mobile bios (TikTok, Instagram, Threads, YouTube) link to
  `/get` with `?utm_source=<network>&utm_medium=bio`. Desktop and developer
  bios (X, LinkedIn, Bluesky, Mastodon, GitHub) link to the home page. Posts,
  replies and descriptions link directly to the target page with UTMs.
- A redirect is invisible to page analytics. Count each `/get` hit with a
  server-side event that keeps the UTMs. [Se]
- An app that needs more than one bio action may serve a hub at `/links`
  instead: `noindex`, out of menus, `sitemap.xml` and `llms.txt`, one
  device-aware primary action above the fold, four secondary links at most.
  An app that retires the hub answers `/links` with a 301 to `/download`
  that keeps the query, so old bios still work. [Se]

### 6.6 Search titles and descriptions

- Every indexed page gives a person a reason to click. The title names what
  they searched for, then the open question or the specific fact that the page
  holds. A definition alone is not enough: the search page already shows it.
- The page answers the question it raises, under a heading that is easy to
  find. A title promises only what the page shows.
- Some readers need the answer at once: safety, scams, health, prices, status
  and help. There, the description states the answer. Never tease it.
- The title is about 60 characters with the brand. The description is one or
  two complete sentences, 160 characters at most. No text cut with "...".
- No two indexed pages share a title or a description.
- An edited title and description win over the template. When a page moves to
  a new address, they move with it.
- A template writes from facts in the page's own data. A missing fact removes
  its phrase; it never leaves a vague one.
- Test a template on half of the pages before all of them get it. Read mobile
  clicks per impression, because desktop can hold bots.
- How to write one, the named structures and our results:
  `playbooks:growth/search-titles-and-snippets`. Do not copy them here.

## 7. Agent access: twins and the agent index

- Every served content page has a twin at its address plus `.md`. The home
  page twin is `/index.md`. [Se] [St]
- The twin comes from the same source as the page. A page with a Markdown
  source serves that source. Every other twin is the exported `<main>`,
  converted at build, so it cannot drift. Navigation, footer, buttons, forms
  and minis are left out; a figure keeps its caption. [Se] (`md-twins.mjs`)
  [St] (`prerender.mjs`)
- The page HTML links its twin:
  `<link rel="alternate" type="text/markdown" href="<twin>">`. [Se] [B] [St]
- A request for the page address with `Accept: text/markdown` gets the twin.
  Both answers send `Vary: Accept`. The negotiated body and the direct twin
  are the same. [Se] [St]
- A `noindex` page's twin sends `X-Robots-Tag: noindex`. [Se]
- `/llms.txt` starts with `# <App>`, a one-line summary, and sections of
  links. Every sitemap page is in it, with a link to its twin. It is
  generated from the site tree and the registries. [Se] [B] [St]
- `/llms-full.txt` holds the full text of the twins (at least help and the
  product pages). [Se] [B] [St]
- An app with an agent surface (MCP connector, skills) has `/agents` with a
  twin that says how an agent connects. [Se] [St]
- Each active locale has its own `llms.txt` under its prefix. [Se]

## 8. Copy

- Every human-facing line on the site goes through the humanizer skill
  before it ships. If the skill does not load, stop and tell mz. [Se] [B]
- No em dashes in rendered copy.
- A claim names only a feature that ships. Planned work links the roadmap
  page. [Se]
- A build check reads the rendered text (twins and agent index) and the
  sources. It fails on a retired term from the app's registry, on roadmap
  words outside the roadmap, and on a hand-typed registry fact. Each app adds
  its own rules to the same script. [Se] (`check-copy.mjs --source`,
  `--rendered`)
- An allowed line carries an allow marker and a comment with the reason. [Se]

## 9. Help center

- Help lives on the site at `/help`, with a twin per guide and `/help.md`. [Se] [B] (`/docs/`)
- The app's capability ledger names, for each capability, the guides that
  explain it, or the open issue that will write them. A build check joins
  both sides: no guide names an unknown capability, no capability names a
  missing guide. [Se] (`check-help-coverage`, septena ADR 0065)
- Help search answers a fixed list of questions, per locale, with the same
  code as the search box. A question that does not find its page in the top
  3 fails the build. [Se] (`check-help-search`, `content/help-questions.json`)

## 10. Localized pages

- The locales come from the app's l10n registry. The default locale has no
  prefix; every other locale is at `/<locale>/`. [Se] [B]
- Each page links its other locales with `hreflang`, plus `x-default`. [B]
- Parity: a locale is active and complete on every surface (pages, twins,
  agent index, help search, share cards), or it is in an allowlist with an
  open issue. The allowlist only shrinks: an active locale in it fails. [Se]
  (`check-l10n-parity`, `content/l10n/allowlist.json`)
- Every build check runs once per active locale. [Se]
- The app's translation rule wins. When translations are paused, the site
  is in the default locale only.
- **Core-backed answer pages.** When a site answers specific search queries
  with numbers or tables, generate one static page per real query and
  interpolate every number in prose from the tested core's table output
  (never hand-typed). Link table rows into the interactive tool with those
  inputs prefilled (`rel="nofollow"`), and only publish queries the core
  computes without brand assumptions. [WERK] (`scripts/answers.mjs`)

## 11. The checks, and when they run

| Check | Proves | Runs |
|---|---|---|
| sync `--check` | The app data copy matches the app's `main` | build, PR and `main` |
| l10n parity | §10 | build |
| help coverage | §9 | build |
| copy (source) | §8 | build |
| minis | [minis.md](minis.md) §12 | build |
| structured data | §6.3 | build, on the output |
| sitemap | §6.1 `lastmod` | build, on the output |
| share cards | §6.4 | build, on the output |
| twins | §7, written and linked | build, on the output |
| copy (rendered) | §8 | build, on the output |
| site nav | sitemap or noindex, reachable, breadcrumb, in `llms.txt`, twin present | build, on the output |
| help search | §9 | build, on the output |
| agent access | §4 challenge, §6.2, §7 on the live site | after deploy, then every 6 hours |

- The build checks are part of `build` (pre and post steps). One command runs
  them all. [Se] (`prebuild`, `postbuild`)
- Every pull request runs the build with every build check on Linux
  (`ubuntu-latest`). A red build check blocks the merge. [Se] [B]
- A pull request never deploys. Use `concurrency` with
  `cancel-in-progress` on pull requests, and `paths-ignore` for docs. [Se]
- A push to `main` builds, checks, deploys, then runs the agent access check
  against the production origin. [Se]
- A step that needs a Mac (scene captures) does not run on pull requests.
  `main` may run on the mini's self-hosted runner. [Se]
- The agent access check requests from outside Cloudflare, with no cookies
  and no JavaScript, as a search agent and as a fetch agent. It checks:
  `robots.txt`, `sitemap.xml`, the agent index, and for every sitemap page:
  status 200, the right content type, `<main>` in the initial HTML, the twin
  link, `Vary: Accept`, the negotiated twin equal to the direct twin, and
  `noindex` carried over. [Se] (`check-agent-access.mjs`)
- A check reports every failure in one run, not only the first, and prints
  one ok line with counts when it passes. [Se]

## 12. A red live check: retry first, then alert

- For a few seconds after a deploy, the Cloudflare edge serves the old and
  the new version. A page fails the live check only when it still fails
  after 3 tries, 15 seconds apart. [Se] (`checkPageSettled`) [St]
  (`deploy-fleet.mjs`, 12 tries for the smoke check)
- Each request has a 15 second timeout. [Se]
- A red live check after deploy makes `main` red. That is a warning
  ([alerts.md](alerts.md) §1): GitHub mails mz once for the run.
- The scheduled live check follows [alerts.md](alerts.md) §2: one warning
  when the incident starts, at most one a day after that, and a recovered
  line. Do this with one issue:
  1. On failure with no open issue titled `Site live check fails`, open it
     with the failures and the run link, label `ready-for-agent`, and fail
     the run.
  2. On failure with the issue open, add a comment at most once a day and
     pass the run with a warning.
  3. On success with the issue open, comment `Recovered` with the run link
     and close it.
- Fix the cause, not the alert ([alerts.md](alerts.md) §5). A failure from
  a transient edge state is noise: change the retry, not the rule.

## 13. Tools

`tools/site-check.mjs` is the shared live-site and AI-agent check, vendored
into app repos as `vendor/factory/site-check.mjs` by `tools/sync.mjs`. It
covers `robots.txt`, `sitemap.xml`, `/llms.txt`, `/llms-full.txt`, HTML
`<main>`, Markdown twins (`suffix` or `index` style), `Vary: Accept`,
`X-Robots-Tag: noindex` on direct-link pages, retries across edge switches,
and the one-issue incident rule in §12 (`--issue-repo`).

`lib/ai-traffic.ts` provides the shared AI crawler and AI-referral matchers for
Workers (`standards/aeo.md` §3). Build-time checks (`check-copy`, `og-cards`,
`md-twins`, `check-structured-data`) still live per site (`septena/site/scripts/`
is the reference).

## 14. Checklist for a new app

- [ ] A site folder or repo, named in the target file.
- [ ] Next.js static export, pnpm, one site tree registry.
- [ ] Cloudflare Worker with static assets, custom domain routes,
      `workers_dev: false`, `CLOUDFLARE_API_TOKEN` secret on the repo.
- [ ] The build reads the app repo; a sync `--check` for any committed copy;
      a registry watch and an app dispatch.
- [ ] `sitemap.xml`, `robots.txt` (sitemap and agent index), canonical
      links, breadcrumbs, JSON-LD.
- [ ] Share cards per page.
- [ ] A title and description per page that give a reason to click (§6.6).
- [ ] Twins, the alternate link, `Accept: text/markdown` in the Worker with
      `Vary: Accept`, `llms.txt`, `llms-full.txt`, `/agents` if the app has
      an agent surface.
- [ ] Copy check with the app's retired terms; humanizer pass on all copy.
- [ ] `/help` with the coverage and search checks.
- [ ] Locales from the app registry, with the parity check and allowlist.
- [ ] CI: every build check on pull requests on Linux; deploy and the agent
      access check on `main`; the scheduled agent access check with the
      issue rule in §12.
- [ ] If the app ships installs: `/get` (redirect by user agent, counted
      server-side) and `/download` (choose another device).
- [ ] A row in the target file for each rule the app does not follow yet.

## Decisions

Defaults chosen 2026-12-01. Each is reversible: change it with a PR here.

1. **Cloudflare Worker with static assets, not Pages.** Septena and
   Starlings use it, and a Worker is needed for twin negotiation and form
   endpoints. One deploy model for both.
2. **Next.js static export for a new site.** Septena is the reference and
   the house stack is Next. Vite sites (Bipe, Starlings) keep Vite: a rewrite
   gives visitors nothing.
3. **Twin address: page plus `.md`.** Septena and Starlings use it. Bipe's
   `/<path>/index.md` is a target difference.
4. **3 tries, 15 seconds apart, for each live page.** Septena's numbers. It
   covers the edge switch (a few seconds) and keeps a full check short.
5. **Agent access check every 6 hours.** Septena's interval. With the issue
   rule in §12 it mails at most once a day.
6. **One issue per live check incident, not a red run every 6 hours.** The
   alerts standard allows one mail at the start and one a day; GitHub mails
   on every red scheduled run.
7. **A product promise about data location overrules Cloudflare.** Bipe
   promises that data stays in Brazil (bipe ADR 0098). Its target names the
   host.
8. **No automatic rollback required.** A static site has no data to
   migrate, and the next deploy fixes it. Starlings rolls back from its
   fleet tool; that stays.
9. **One install link (`/get`), not a bio hub or Linktree.** A redirect by
   user agent takes a visitor to their install in one tap, and every
   surface shares one link. Septena retired its `/links` hub for it on
   2026-12-05 (septena/site#276). A third-party hub adds a hop in mobile
   in-app browsers and splits analytics.
