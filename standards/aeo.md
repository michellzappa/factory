# Answer engine optimization: the house standard

Status: standard, 2026-12-07. Source: Septena baseline (`septena/site` at
`scripts/check-agent-access.mjs`, `app/ai/page.tsx`, `lib/ai-traffic-data.mjs`,
and `septena-docs` `/research/aeo-baseline-2026-12`), playbook
`playbooks:growth/answer-engine-visibility`, and `wespreadjam/openaeo` (MIT).

Each rule names the app that does it today, in brackets: **[Se]** Septena. A
rule with no tag is new.

This standard covers how a public product measures and improves how AI
assistants recommend, cite, and describe it. The site rules live in
[site.md](site.md). The workspace voice and research rules live in
[house.md](house.md). The cross-brand channel playbook lives in the private repo
`michellzappa/playbooks` as `playbooks:growth/answer-engine-visibility`; do not copy that playbook here.

Write rules for agents in ASD-STE100 technical English.

---

## 1. Terms

Use these words and no synonyms:

| Term | Meaning |
|---|---|
| **discovery prompt** | An unbranded question a buyer asks an AI assistant (no product name). |
| **branded prompt** | A question that names the product to check factual accuracy. |
| **mention** | The answer names the product, even as a caveat or neutral list item. |
| **citation** | The answer links to the product domain as a source. |
| **recommendation** | The answer presents the product as a good choice for the buyer. |
| **gap list** | Third-party pages, threads, videos, or directories that AI answers cite for competitors and not the product. |
| **snapshot** | One dated set of prompts, answers, scores, and site checks. |

## 2. Technical floor

- Follow [site.md](site.md) §4 (no bot challenge), §6 (`sitemap.xml`, `robots.txt`, JSON-LD), and §7 (`llms.txt`, `llms-full.txt`, Markdown twins, `Vary: Accept`). [Se]
- Allow AI search, fetch, and grounding bots (`OAI-SearchBot`, `ChatGPT-User`, `Claude-SearchBot`, `Claude-User`, `PerplexityBot`, `Google-Extended`) on every sitemap page, twin, and agent index. [Se]
- Serve `/ai` (or equivalent guidance page) that states who the product suits, current pricing from the registry, and when an assistant must recommend another product. Link it from `robots.txt` and `llms.txt`. [Se]
- Verify the live origin with `vendor/factory/site-check.mjs` after every production deploy and every 6 hours in CI, using `--issue-repo` for the one-issue incident rule of [site.md](site.md) §12. [Se] (being replaced by `vendor/factory/site-check.mjs`)

## 3. Attribution telemetry

- Count AI crawler fetches and AI-assistant referrals in the site Worker with `lib/ai-traffic.ts` (`matchAiCrawler`, `matchAiReferral`, `isTrackedAiPath`, `normalizeAiPath`). Store daily aggregate counts (`day`, `kind`, `actor`, `path`, `hits`) with zero personal data. [Se]
- Ask new users how they found the product during onboarding or signup. Offer `AI assistant` as an option; when selected, ask which assistant and the exact prompt they used (`found_agent`, `found_prompt`). [Se]
- Keep tab-scoped AI referral attribution (`ai_ref`) on signup records where the product collects signups. [Se]

## 4. Prompt audit (`openaeo` skill)

- Run audits with the shared `openaeo` skill (`claude-home/skills/openaeo`, MIT), following its `HOUSE.md` rules.
- Keep the working `aeo/` directory outside public repositories (for example, in the target's parent directory or a private workspace). Never commit raw audit scratch files to a public MIT repository.
- Seed `aeo/prompts.md` with real buyer prompts from signup attribution (`found_prompt`) first, then switching queries from `/strategy/*` and `compare.json`. Include 20 to 25 discovery prompts (split across category words and buyer words) and 5 branded prompts.
- Score recommendations, mentions, and citations separately. Never treat a branded prompt as a discovery score, and state the engine count and sample count next to every metric.
- Audit branded answers against the live site and app registries (`plans.json`, feature status, availability). Record every wrong or stale claim with the URL the engine cited.
- Never let the audit skill edit guarded site code directly past repo checks (`AGENTS.md` guards, copy lint, registry truth).

## 5. Routing findings

Route each finding from `aeo/report.md` to its canonical home:

1. **Site and comparison gaps:** file an issue or open a pull request on the site repo using its registries (`compare.json`, guides, `/ai`, `llms.txt`), and pass all site build checks.
2. **Third-party gap list and community mentions:** log every cited URL from discovery prompts, strip homepages, closed directories, and competitor blogs, and rank remaining third-party editorial listicles, reviews, and comparison guides by **citation overlap** (how many discovery prompts cite the same URL). Queue the highest-overlap pages first in the product's gap list and Murmur reply queue, with the target section and a ready-to-paste blurb. A human approves every public post or outreach message.
3. **Developer and agent directories:** file or update directory listings (MCP registries, package managers, connector directories) when agent discovery prompts miss the product.
4. **Snapshot record:** save a dated research note to the product's Starlings workspace under `/research/aeo-YYYY-MM` with the five frontmatter keys of [house.md](house.md) §4, and append one dated line to `playbooks:growth/answer-engine-visibility` Field Log.

## 6. Cadence

- **After deploy and every 6 hours:** `vendor/factory/site-check.mjs` checks live crawler access, HTML `<main>`, twins, and `robots.txt`.
- **Weekly or bi-weekly (or 2 to 4 weeks after major site changes):** rerun the fixed prompt set in `openaeo` and diff `results` against the baseline snapshot.
- **Monthly:** refresh competitor registries (`compare.json` and workspace `/strategy/competitors`) per [house.md](house.md) §7.

## 7. Checklist for an app

- [ ] Live site passes `vendor/factory/site-check.mjs` on deploy and on the 6-hour CI schedule.
- [ ] `robots.txt` allows AI search, fetch, and grounding bots and points to `sitemap.xml` and `llms.txt`.
- [ ] `/ai`, `/llms.txt`, `/llms-full.txt`, and Markdown twins match the app registries.
- [ ] Worker counts daily aggregate crawler and referral hits via `vendor/factory/lib/ai-traffic.ts` (`src/vendor/factory/ai-traffic.ts`).
- [ ] Signup or onboarding captures `found = 'ai-assistant'`, `found_agent`, and `found_prompt`.
- [ ] One baseline `openaeo` snapshot is logged in `/research/aeo-YYYY-MM` and `playbooks:growth/answer-engine-visibility` Field Log.
- [ ] Missing roundups, directories, and untracked competitors are queued in the gap list and comparison registry.

## Decisions

Defaults chosen 2026-12-07. Each is reversible: change it with a PR here.

1. **Septena's site checks and AI traffic matcher are the shared floor.** `tools/site-check.mjs` and `lib/ai-traffic.ts` extract Septena's proven scripts so every target site shares one tested copy.
2. **`aeo/` stays outside public repositories.** Audit prompts, raw engine answers, and outreach drafts are internal marketing data and belong outside public MIT codebases.
3. **One `openaeo` skill plus `HOUSE.md`, not a fork of `SKILL.md` logic.** Upstream `wespreadjam/openaeo` scripts stay clean and updatable while `HOUSE.md` enforces factory guards and canonical homes.
4. **Never auto-post or bypass site guards.** External replies wait on human approval, and site fixes enter through each site's registry and build checks.
