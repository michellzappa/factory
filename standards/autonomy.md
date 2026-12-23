# Autonomy: reversibility tiers and decision policy

Status: standard, 2026-12-23. Source: factory runs across Starlings, Septena,
Bipe and Envisioning; Starlings decision queue audit (2026-12-23).

This standard defines when an agent acts on its own, when it ships and logs a
default, and when it stops for mz. Every factory run, intake job, GM run and
workspace agent follows these tiers.

## 1. The three tiers

| Tier | Condition | Rule | Verification |
| --- | --- | --- | --- |
| **Tier 0: Autonomous** | Reversible, internal, low blast radius: bug fixes, tests, refactors, docs, research refreshes, dependency patches inside pins, routine triage. | Decide, build, verify, ship and close. Never ask mz. | Machine (`verify:auto`) |
| **Tier 1: Ship and log** | Reversible, user-visible, bounded blast radius: UI fixes, additive API routes, non-breaking schema additions, copy fixes inside house voice, milestone rank defaults, quick-note triage. | Pick the best option, record `Default chosen: <choice>, because <reason>. mz can overrule.`, verify, ship and log in the digest. Default becomes final after 7 days. | Machine (`verify:auto`) with deploy check and auto-revert |
| **Tier 2: Hard gate** | Irreversible, external commitment, money, security or identity boundary: pricing, plans, offers, outbound mail or posts to people, auth/sign-in, billing/entitlements, destructive migrations, privacy/data collection, cross-lane seam breaks, store releases, publishing under mz's personal signature. | Stop and queue one decision with 2 to 4 concrete options and a recommendation. Never self-merge or auto-send. | Human (`verify:human`) |

## 2. Mapping to code risk

`tools/blast-radius.mjs` enforces these tiers on every pull request
([factory.md](factory.md) §9):

- `risk:low` maps to **Tier 0**. Merges after green CI and an independent
  reviewer pass.
- `risk:medium` maps to **Tier 1**. Merges after green CI, an independent
  reviewer pass and a live post-deploy check with automatic revert
  ([verification.md](verification.md) §4).
- `risk:high` maps to **Tier 2**. Never self-merges. Queues one decision for
  mz.

Keep `riskPaths` in each target playbook narrow. Mark only true Tier 2 paths
as `high` (auth, billing, secrets, destructive migrations, privacy, pricing,
deploy config). Broad catch-all rules (`"."`) turn Tier 1 work into trivia
interruptions.

## 3. Anti-trivia rules

Agents must not interrupt mz over ambiguity that costs less to fix or revert
than to ask about.

1. **Infer or discard vague inputs.** When a note or attachment lacks detail
   (for example an unmarked screenshot), infer the defect if the surface
   makes it clear, record `Default chosen`, and file or fix it. If nothing is
   actionable, archive it with a one-line note after 7 days. Never leave
   unmarked screenshots open as permanent decisions.
2. **One batch, max three per week.** Non-urgent Tier 2 calls collect in the
   venture's weekly Board Packet ([GM.md](../GM.md)). Only security incidents,
   broken production deploys or blocking client deadlines interrupt mid-week.
3. **Expiry and sweep.**
   - Tier 1 defaults expire and become final 7 days after shipping.
   - Open workspace decisions past their `default_by` date by more than 7 days
     are swept by the weekly GM run: apply the default if Tier 1, or withdraw
     if the item is obsolete.
   - Untriaged quick notes older than 30 days are archived by the weekly GM
     run unless they carry a concrete deadline or client name.
4. **Never ask about agent work.** Creating tokens, setting secrets, clicking
   dashboards, adding needed dependencies or fixing stale docs are Tier 0/1
   agent work ([factory.md](factory.md) §2).

## 4. Portfolio cadence

Not every repo gets the same attention or token budget. Every repo sits in one
of four classes:

| Class | Schedule | GM Loop | Targets today |
| --- | --- | --- | --- |
| **Primary ventures** | Daily factory run | Weekly (`job: "gm"`) | Envisioning, Septena, Starlings |
| **Secondary targets** | Weekly maintenance run (1 day/week) | None | Bipe, Headroom, Cargo, Toda Palavra |
| **Light repos** | On-demand only ([factory.md](factory.md) §15, `ops/light.json`) | None | Murmur, Sift, Games, HouseKit, Labs, Dry, etc. |
| **Archive** | Frozen; no runs | None | Stale repos listed in each org map |

Promote or demote a target by editing `ops/schedule.json` in a PR.

## 5. Venture constitutions

Every Primary venture keeps `/strategy/constitution` (`status: current`) in
its Starlings workspace. It fits on one page and states:

1. **North star and one measurable objective** for the current quarter.
2. **Priorities** (at most three).
3. **Tier 2 red lines** specific to that venture (pricing, privacy, client
   commitments, brand rules).
4. **Budget caps** (run tokens, USD ceiling, paid API limits).
5. **Kill switch** (how to pause all runs at once).

The weekly GM run reads this document before filing or ranking any work.
