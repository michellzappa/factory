# The factory map

Everything the house does the same way, or should, across its apps. A new app
starts here: each row says what the practice is, where it lives today, and
which app does it best. A row becomes a standard in `standards/` when we
write the rule and the shared tool.

Apps: **St** Starlings, **Se** Septena (app, site, studio), **Bi** Bipe,
**He** Headroom.

Status: **standard** = a rule in `standards/` with a tool. **next** = the
next standard to write. **candidate** = shared in practice, no rule yet.

## 1. Intake and planning

| Practice | Seen in | Best today | Status |
|---|---|---|---|
| Tasks and screenshots become GitHub issues (task triage, desktop triage) | St, Se, Bi | St (`starlings-tasks-triage`) | candidate |
| Issue lifecycle and labels: triage, ready-for-agent, blocked | St, Se, Bi | | next (factory) |
| Milestones and the milestone review | St, Bi, Se | St (`docs/MILESTONES.md`) | next (factory) |
| Decisions: ADRs for hard-to-undo choices, specs for features | Bi (numbered ADRs), Se (`*_SPEC.md`), St (`docs/`) | Bi | candidate |
| Questions to mz queue as Starlings decisions, not chat | St, Bi, Se | | next (factory) |
| Feature map and platform parity matrix | St, Se, Bi | Bi (`platform-parity.md`, generated feature map) | candidate |
| Glossary and retired terms, checked in CI | He, St, Se | He (`check-glossary-copy.sh`) | candidate |

## 2. Agent operations

| Practice | Seen in | Best today | Status |
|---|---|---|---|
| The factory run: triage, implement, review, morning report | St, Se, Bi | | **standard** ([factory](standards/factory.md)) |
| `AGENTS.md` layout, with `CLAUDE.md` as `@AGENTS.md`, plus `docs/agents/` playbooks | all | | candidate |
| Worktrees per session, sweep of old worktrees | St (`worktrees-sweep`), Se (`wt-new`, `wt-done`) | St | candidate |
| Machine locks and remote builds on the mini | St (`build-lock`, `gate-lock`), all via `remote-build` | St | candidate |
| Device builds to mz's phone from CI | Se (`device-build-request.yml`), skill `cloud-device-builds` | Se | candidate |
| Land queue or PR-and-merge, agents merge their own work | St (land queue), Bi, Se, He (PRs) | | next (factory) |

## 3. Code and architecture

| Practice | Seen in | Best today | Status |
|---|---|---|---|
| Registries: one source, generated per platform | Se (`registry/`), Bi (`bipe-shared` generators), St (`gen-swift-registries`) | Se | candidate |
| Shared wire contracts and compat checks across clients | St (`packages/contracts`, `check-wire-compat`), Bi (`bipe-shared/api`, test vectors) | St | candidate |
| Design tokens and design lint | Se (`registry/tokens.json`, `lint-design`), Bi (`bipe-shared/design`) | Se | candidate |
| A change ships on every platform (Mac, iPhone, iPad, Android, web, Windows) | all | Bi | candidate |
| Localization with parity checks | St (`check-l10n-literals`), Se (`registry/l10n`, site `check-l10n-parity`), Bi (pt-BR first) | Se | candidate |
| Accessibility checks | Bi (`a11y.mjs`), Se (`lint-row-tap-targets`) | Bi | candidate |
| Zero or few dependencies; XcodeGen for Apple; pnpm for web | all | | candidate |

## 4. Quality gates

| Practice | Seen in | Best today | Status |
|---|---|---|---|
| One verify command (fast and full) that CI and hooks share | St (`verify-fast.sh`, `verify.sh`, `verify:changed`), Bi (`scripts/verify`) | St | **standard** ([gates](standards/gates.md)) |
| Copy lint and the humanizer pass for public text | St (`check-copy`), Se (`lint-shell-copy`, site `check-copy`) | Se | **standard** ([gates](standards/gates.md) §3) |
| Secrets scan, `SECURITY.md`, security proof | St (gitleaks, `check-security-proof`), all (`SECURITY.md`) | St | **standard** ([gates](standards/gates.md) §4) |
| Licences, notices, OSS licence screen, provenance | Bi (`licences.mjs`, `provenance.yml`), St (`NOTICE`) | Bi | candidate |
| Docs freshness: a stale doc fails the check | St (`check-docs`, `docs-freshness`) | St | **standard** ([gates](standards/gates.md) §5) |
| Alerts: one digest per run, once a day per incident, recovered lines; PR runs never mail | St (`ops.ts`), Bi (Magalu daily) | St | **standard** ([alerts](standards/alerts.md)) |

## 5. Release and distribution

| Practice | Seen in | Best today | Status |
|---|---|---|---|
| Changelog: one file per visible change, gates, in-app and web | all | | **standard** ([changelog](standards/changelog.md)) |
| Versioning: one version file, build number from commit count | St (`VERSION`), Bi (`version.json`), He (`host/VERSION`), Se (`stamp-version.sh`) | St | **standard** ([versioning](standards/versioning.md)) |
| Release cut: one script, rerunnable, refuses a red build | St (`cut-release.sh`, `check-release-green`), He | St | **standard** ([versioning](standards/versioning.md)) |
| TestFlight, Play and Mac direct download (notarize, R2, Sparkle feed) | St, He, Se, Bi | St | candidate |
| TestFlight build age watch | St (`testflight-age.yml`) | St | **standard** ([store](standards/store.md) §9) |
| In-app updater (Sparkle) for Mac apps outside the store | St, He | He | candidate |

## 6. Store presence

| Practice | Seen in | Best today | Status |
|---|---|---|---|
| Store metadata as files, uploaded by a tool, never typed into forms | Se (studio `appstore/`, fastlane), Bi (`asc.mjs`, `play.mjs`, `bipe-shared` app store data) | Bi | **standard** ([store](standards/store.md)) |
| Store screenshots from UI tests, framed by a renderer | Se (`ScreenshotTests`, studio panels), Bi (`store-captures`), He (`frame_appstore_screenshots.py`) | Se | **standard** ([store](standards/store.md)) |
| Play Store graphics from the same panels | Se (`gen-playstore-assets.swift`), Bi | Se | **standard** ([store](standards/store.md)) |

## 7. Marketing and brand

| Practice | Seen in | Best today | Status |
|---|---|---|---|
| Marketing site: static, on Cloudflare, fed from the app repo at build | Se (`site`, Next static), Bi (`bipe-web`, Vite), St (`web/marketing`), He (GitHub Pages in `docs/`) | Se | **standard** ([site](standards/site.md)) |
| Site checks: sitemap, structured data, OG cards, Markdown twins, nav | Se (site `check-*`, `og-cards`, `md-twins`) | Se | **standard** ([site](standards/site.md)) |
| Agent access: `llms.txt`, agent-readable pages, checked | Se (`check-agent-access`), St (`llms.txt`) | Se | **standard** ([site](standards/site.md)) |
| Minis: small interactive in-app mockups on the site, from the app's registries and one cast of sample people, scripted, never scroll, also feed store captures | Bi (`bipe-web/src/sim`, `/elenco/`, `scene-captures`), St (`MiniStarlings`, tentpole minis), Se (site `task-ui` minis, `check-minis`) | Bi (data), St (player), Se (checks) | **standard** ([minis](standards/minis.md)) |
| Product shots studio: 3D device renders, bento tiles, photo composites, video loops | Se (`studio`: Blender, bento, photo, video), Bi (`scene-captures`, `store-images`), He (`compose_menubar_preview.py`) | Se | candidate |
| App icons generated from source, never hand-exported | Se (`generate-app-icons`, `dial-svg`), He (`render_icon.py`), Bi (`gen-app-icons`) | | candidate |
| Brand assets and press kit | Se (`build-press-kit`, `sync-brand`), Bi (`brand-images`), skill `brand-asset` (Envisioning) | Se | candidate |
| Social content: post queue, feed preview, voice per lane | Se (studio content factory) | Se | candidate |
| News to users: a weekly post drafted by an agent, sent on mz's yes | Bi (ADR 0296) | Bi | candidate |
| Public roadmap and development activity | Se (`sync-roadmap`, changelog activity) | Se | candidate |
| Voice guide per product, plus the humanizer | Bi (`linguagem.md`), Se (`PREMIUM_LANGUAGE.md`), St | Bi | candidate |

## 8. Product operations

| Practice | Seen in | Best today | Status |
|---|---|---|---|
| Help center, with coverage and search checks | St (`docs/help`), Se (site `check-help-coverage`) | Se | **standard** ([site](standards/site.md) §9) |
| Feedback and support from inside the app | St (`SUPPORT.md`), Se (`feedback.md`) | | candidate |
| Agent surface: an MCP connector per app, skills, directory listing | St, Se (`skills/`, connector directory), Bi (`mcp.md`) | Se | candidate |
| Telemetry and analytics, privacy-first, documented | He (`telemetry/`), St (`ANALYTICS.md`) | He | candidate |
| Privacy policy, terms, data requests, LGPD or GDPR flows | St (`legal/`, `DATA_REQUESTS.md`), Bi (LGPD) | St | candidate |
| Hosting: Cloudflare Workers and D1, production config checks | St (`deploy-fleet`, `check-production-config`), Se (workers) | St | candidate |
| Beta onboarding and first run | Se (`BETA_ONBOARDING_SPEC`), St, Bi (`onboarding.md`) | | candidate |

## Order

1. Changelog (done).
2. Factory run (done).
3. Versioning and release cut (done).
4. Quality gates (done).
5. Minis (standard done; shared tools next, see docs/minis-tooling.md).
6. Store presence (standard done; a shared upload tool and renderer next).
   Product shots: one studio shared by all apps.
7. Marketing site, site checks, agent access and help center (done).
8. The rest, one standard at a time.
