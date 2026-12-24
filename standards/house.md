# House documents: voice, strategy, research

Status: standard, 2026-12-03. Source: the Starlings workspaces read over MCP
on 2026-12-03: Septena (`/house/readme`, `/house/language` v12, `/strategy`,
36 documents), Envisioning (`/house/readme` with the frontmatter contract,
`/strategy/readme`), Hermetics (`/house/language`,
`/strategy/positioning`), HQ (`/voices/mz-voice`, `/playbooks/*`),
Uitwijken (template only). Repos: `bipe-chat/bipe` (`docs/design/linguagem.md`,
`docs/design/identity.md`, ADR 0296, `docs/agents/news.md`, AGENTS.md
research rules), `bipe-chat/bipe-shared` (`product/appstore.md`,
`product.json`, `compare.json`, `cast.json`), `septena/studio`
(`content/waves.json`, `posts.json`), `michellzappa/headroom`
(`docs/product.md`, `docs/glossary.md`), Murmur ADR 0020.

Each rule names the product that does it today, in brackets: **[Se]**
Septena, **[B]** Bipe, **[St]** Starlings, **[He]** Headroom, **[Hm]**
Hermetics, **[En]** Envisioning. A rule with no tag is new.

This standard covers the documents that say how a product talks, who it is
for, where it stands, and what its people tell us: voice, design, positioning,
competitors, social, research. Store listings follow [store.md](store.md);
the site follows [site.md](site.md); support messages follow
[feedback.md](feedback.md).

Write rules for agents in ASD-STE100 technical English. The house documents
themselves are written for people and agents in the product's own voice.

---

## 1. Terms

| Term | Meaning |
|---|---|
| **workspace** | The product's Starlings workspace. Agents read it over its MCP connector. |
| **house document** | A document in the workspace's `/house` folder. A rule, not history. |
| **outside text** | Anything a person outside the team reads: site, store, social, support reply, changelog, agent page, offer. |
| **correction** | mz or a member changes an agent's draft. |
| **claim** | A sentence in outside text that says the product does something. |

## 2. Two places, one split

- **The workspace holds judgment:** voice, design, positioning, readers,
  competitors, social plans, research, decisions. People edit it; agents
  read it. [Se] [Hm] [En]
- **The repo holds what code reads:** store listing files, product facts and
  feature status, the changelog, glossary and UI strings, personas (cast),
  the compare matrix. A script checks them. [B] (`bipe-shared/product/`) [Se]
- A fact lives in one place. The other place links it. The workspace
  `/house/readme` has a `Where truth lives` table with repo paths. [Se]
- A repo document that moved to the workspace is deleted, not left as a
  stub. A stub that a file still cites is a broken link. [B] is the
  exception to fix.
- Every product has a workspace. A product with no workspace uses HQ with a
  folder per product until it gets one. [He] [St] are the exceptions to fix.
- The app repo's `AGENTS.md` names the workspace and says: read
  `/house/readme` before writing outside text.

## 3. The required documents

In the workspace:

| Path | Holds | Best today |
|---|---|---|
| `/house/readme` | Kind of outside text → its standard; rules for every document; the correction loop (§5); `Where truth lives` | [Se] |
| `/house/language` | The one-line pitch, voice, say and never-say, tentpoles with status, the reader, rules per surface (site, store, social, support, changelog, agent pages), decisions, corrections | [Se] |
| `/house/design` | The look: type, colour, marks, image rules. Links the token file in the repo. | [En] [Hm] |
| `/strategy/readme` | A dated index. Names the documents that are current. | [En] |
| `/strategy/positioning` | The line, the stance, the readers with evidence, non-goals, pricing pointer, decisions | [Hm] |
| `/strategy/competitors` | Each competitor, what it does, where we differ, sources, the date checked. Checked every quarter. | [B] (`compare.json`) |
| `/strategy/social` | Accounts, bets, waves, the launch plan, rules per channel | [Se] |
| `/research/` | One dated note per interview or test; `/research/feedback-YYYY-MM` | none |

In the repo, by the other standards: the store listing file
([store.md](store.md)), the changelog ([changelog.md](changelog.md)), the
data register ([privacy.md](privacy.md)), and:

- A product facts file with the status of each feature on each surface
  (`ships`, `partial`, `planned`, `no`): the feature map, `features.json`
  ([feature-map.md](feature-map.md)). [B] (`parity.json`, `product.json`) [Se]
  (feature map)
- A glossary or UI string source with a copy check. [He]
  (`check-glossary-copy.sh`) [St] (`check-copy.mjs`)
- `compare.json` when the site has a compare page. [B]

Shared across products: mz's own voice (HQ `/voices/mz-voice`) and the
playbooks (private repo `michellzappa/playbooks`, `playbooks:*`). A product page says only what mz may
claim for it. [En]

## 4. Frontmatter

Every workspace document carries five keys. [En]

    date: 2026-12-03
    status: current        # current | dated | superseded | draft
    owner: mz
    supersedes: "[[…]]"     # or superseded_by
    source: repo@sha | granola id | url

- `current` governs today and has no date in its title. `dated` was true
  when written and says when in its title.
- A document that stops being true becomes `superseded` with a link to what
  replaces it, in the same edit that writes the replacement. [Se] `/brand/*`
  is current but describes a retired app: the exception to fix.

## 5. The correction loop

- Before an agent writes outside text, it opens `/house/readme` and the
  standard it names. [Se] [En]
- When a person corrects the draft, the agent proposes the correction as one
  rule line in that standard, with the date. It writes it with `docs_write`
  only on the person's yes. [En] [Se]
- One rule per line. A rule that repeats an earlier one replaces it.
- Agents never change a house document on their own. They may propose.
- The connector instructions of each workspace state this loop. [Hm] HQ
  lacks it: the exception to fix.

## 6. Claims follow status

- A claim names only a feature whose status is `ships` on every platform the
  sentence covers. `partial` names the platforms. `planned` is never a claim.
  [Se] [B]
- The store listing check and the site copy check read the status file.
  [B] (`check-appstore.mjs`)
- Every outside text passes the humanizer before it ships. No em dashes.
  [all]

## 7. Research

- Research lands in the workspace in the same session that did it. Each note
  has a date, its sources, and marks what is not verified. [B]
- One note per interview, test or field visit in `/research/`.
- Once a month, an agent writes `/research/feedback-YYYY-MM` from the
  product's support inbox ([feedback.md](feedback.md)): themes, counts, quotes
  without names, the issues they link. It is a draft until a person marks it
  current.
- A competitor check is a research note first. It changes
  `/strategy/competitors` and `compare.json` in the same session. [B]
  (`bipe-compare-refresh`, monthly)

## 8. News to people

- A weekly post to users, drafted by an agent from the changelog, sent only
  on mz's yes. [B] (ADR 0296, `docs/agents/news.md`)
- The draft follows `/house/language` rules for the news surface.

## 9. Tools that copy workspace facts

- A tool that needs positioning, readers or red lines reads the workspace.
  It does not keep its own copy. Murmur generates its project card with
  `sync_starlings_context` and never edits it by hand. (Murmur ADR 0020)
- A copy that differs from the workspace is a bug in the copy.

## 10. Where the house lists its apps

- Every app is in two registries: `targets/` or `ops/light.json` here, and
  `lib/apps.ts` in `michellzappa/blog`. The second one feeds
  centaur-labs.io (the apps Centaur Labs publishes) and
  michellzappa.com/apps (every app).
- An app joins `lib/apps.ts` on the day its own site or its public repo is
  live. An app that waits for a store, with no site, joins on release day
  (`unreleased`). The summary says so when the app is not in a store yet.
- The controller in [privacy.md](privacy.md) §8 decides the host: a Centaur
  Labs app is on centaur-labs.io.
- `tools/floor.mjs` checks it (`studio-page`). An app that stays off the list
  has its reason in `ops/floor.json`.
- This repo is public. An app whose name must stay private is in neither
  registry, and no issue or doc here names it.
- **Bundle IDs and Android package names.** Centaur Labs house apps use
  `com.centaur-labs.<slug>` on Apple platforms and `com.centaurlabs.<slug>`
  on Android (Android package names cannot hold a hyphen). Standalone brand
  apps with their own domain use the reversed product domain
  (`chat.bipe.app`, `com.septena.tasks`, `app.todapalavra`). Do not use
  `io.centaurlabs.*` for new apps.

## 11. Checklist for a new product

- [ ] A row in both registries of §10.

- [ ] A Starlings workspace with the connector instructions of §5.
- [ ] `/house/readme`, `/house/language`, `/house/design`.
- [ ] `/strategy/readme`, `/strategy/positioning`, `/strategy/competitors`,
      `/strategy/social`.
- [ ] `/research/` with the first note.
- [ ] Repo: product facts with feature status, glossary or strings with a
      copy check, `AGENTS.md` line to the workspace.
- [ ] Every document has the five frontmatter keys.

## Decisions

Defaults chosen 2026-12-03. Each is reversible: change it with a PR here.

1. **Judgment in the workspace, facts code reads in the repo.** Septena,
   Bipe and Envisioning already split it this way; a check cannot read a
   workspace, and a person does not edit JSON.
2. **`/house/design` instead of `/brand`.** Envisioning and Hermetics keep the
   look next to the voice; Septena's `/brand` went stale.
3. **Septena's `/house/language` is the model.** It is the only one with
   rules per surface and a decisions table.
4. **A monthly feedback synthesis.** No product turns support into research
   today, and the inbox already holds the messages.
5. **Quarterly competitor check.** Bipe checks monthly; quarterly is the
   floor for the others.
