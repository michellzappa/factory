# The factory map

Everything the house does the same way, or should, across its apps. A new app
starts here: each row says what the practice is, where it lives today, and
which app does it best. A row becomes a standard in `standards/` when we
write the rule and the shared tool.

Apps: **St** Starlings, **Se** Septena (app, site, studio), **Bi** Bipe,
**He** Headroom, **En** Envisioning, **TP** Toda Palavra, **We** WERK.

Status: **standard** = a rule in `standards/` with a tool. **next** = the
next standard to write. **candidate** = shared in practice, no rule yet.

## 1. Intake and planning

| Practice | Seen in | Best today | Status |
|---|---|---|---|
| Intake: every source (tasks, support inbox, backlog files, stray issues on code repos, outside authors, security reports) ends in one tracker | St, Se, Bi, He, TP | Se (Septena Apps projects, intake job every 6 hours) | **standard** ([intake](standards/intake.md)) |
| Issue lifecycle and labels: triage, ready-for-agent, blocked | St, Se, Bi | | next (factory) |
| Milestones and the milestone review | St, Bi, He, Se (`docs/ROADMAP.md`) | St (`docs/MILESTONES.md`) | next (factory) |
| Decisions: ADRs for hard-to-undo choices, specs for features | Bi (numbered ADRs), Se (`*_SPEC.md`), St (`docs/`) | Bi | candidate |
| Questions to mz: in the session when mz is there; unattended runs queue them on the issue and in the workspace. Defaults are never asked. | St, Bi, Se | | **standard** ([factory](standards/factory.md) §2) |
| Feature map and platform parity matrix | St, Se, Bi | Bi (`platform-parity.md`, generated feature map) | **standard** ([feature-map](standards/feature-map.md)) |
| Glossary and retired terms, checked in CI | He, St, Se | He (`check-glossary-copy.sh`) | candidate |

## 2. Agent operations

| Practice | Seen in | Best today | Status |
|---|---|---|---|
| The factory run: triage, implement, review, morning report | St, Se, Bi | | **standard** ([factory](standards/factory.md)) |
| Factory schedule: one file in git, one scheduler on the mini and on each machine a run names in `host` (`ops/schedule.json`, `tools/factory-cron.mjs`) | St, Se, Bi, He | | **standard** ([factory](standards/factory.md) §13) |
| Light repos: repos that are not targets get no scheduled run, only five standards (agents pointer, changelog, versioning, gates, privacy when they ship); registry `ops/light.json` | Murmur, Sift, games, HouseKit and its apps, TinyAppie, michellzappa.com, Cartogram, StarPath, Athanor, Labs | | **standard** ([factory](standards/factory.md) §15) |
| `AGENTS.md` layout, with `CLAUDE.md` as `@AGENTS.md`, plus `docs/agents/` playbooks | all | | candidate |
| One global instructions file for every harness: `claude-home/CLAUDE.md`, linked by its `bin/sync` as `~/.claude/CLAUDE.md`, `~/.codex/AGENTS.md`, `~/.pi/agent/AGENTS.md` and `~/.gemini/config/AGENTS.md` | all | claude-home | candidate |
| Worktrees per session, sweep of old worktrees | St (`worktrees-sweep`), Se (`wt-new`, `wt-done`) | St | candidate |
| Machine locks and remote builds on the mini | St (`build-lock`, `gate-lock`), all via `remote-build` | St | candidate |
| UI tests that an agent runs on the mini, with captures it looks at, in the apps where mz asked for it | We (`scripts/ui-test.sh`) | We | candidate |
| Device builds to mz's phone from CI | Se (`device-build-request.yml`), skill `cloud-device-builds` | Se | candidate |
| Land queue or PR-and-merge, agents merge their own work | St (land queue), Bi, Se, He (PRs) | | next (factory) |
| Branch rulesets and protected release environments; `verify` mirrors the required checks | Bi (`main` ruleset in `bipe-shared`, `bipe-api`, `bipe-web` AGENTS.md), Se (`docs/DEVICE_BUILDS.md`) | Bi | candidate |
| Codebase map and hotspots for agents, generated | St (`code-hotspots.mjs`, `gen-doc-map.mjs`), Se (`registry/code-map.json`, site `check-code-map`), Bi (`docs/codebase-map.md`) | St | candidate |
| Traps and learnings log for agents | Bi (`docs/learnings.md`), Se (`backend/LEARNINGS.md`), all (AGENTS.md traps) | Bi | candidate |

## 3. Code and architecture

| Practice | Seen in | Best today | Status |
|---|---|---|---|
| Registries: one source, generated per platform | Se (`registry/`), Bi (`bipe-shared` generators), St (`gen-swift-registries`) | Se | candidate |
| Shared wire contracts and compat checks across clients | St (`packages/contracts`, `check-wire-compat`), Bi (`bipe-shared/api`, test vectors) | St | candidate |
| Design tokens and design lint | Se (`registry/tokens.json`, `lint-design`), Bi (`bipe-shared/design`) | Se | candidate |
| A change ships on every platform (Mac, iPhone, iPad, Android, web, Windows) | all | Bi | **standard** ([every-platform](standards/every-platform.md)) |
| Languages and markets: one source for the words, parity checks, a study per market, a review mark | We (`spec/lang/`, `spec/markets.json`, `gen-lang.mjs`), St (`check-l10n-literals`), Se (`registry/l10n`, site `check-l10n-parity`), Bi (pt-BR first) | We | **standard** ([languages](standards/languages.md)) |
| Android text, icons and colours generated from the Apple sources | We (`gen-android-strings.mjs`, `gen-android-glyphs.mjs`, `gen-android-theme.mjs`) | We | candidate |
| One core per language, held together by golden cases and seeded random cases | We (`spec/golden/`, `fuzz-parity.mjs`), TP (`data/fixtures/`), Bi (test vectors) | We | **standard** ([every-platform](standards/every-platform.md) §4) |
| Haptics: one house vocabulary of named haptics, modern APIs, the same feel on every platform | Bi (ADR 0134, `registries/haptics.json`), Se (`SeptenaCore/Haptics.swift`, `SeptenaHaptics.kt`), TP (`Haptics.swift`, `Haptics.kt`), the games monorepo (`GameShell/GameHaptics.swift`, one vocabulary for EST, SEEP, DIG and ALIBI) | Bi | **standard** ([haptics](standards/haptics.md)) |
| Accessibility checks | Bi (`bipe-app/tools/a11y.mjs`), Se (`lint-row-tap-targets`) | Bi | candidate |
| Zero or few dependencies; XcodeGen for Apple; pnpm for web. The house defaults are in [stack](standards/stack.md) | all | | candidate |
| Shared Rust core, released as a pinned, versioned artifact | Se (`core/`, ADR 0025, `core-release.yml`, `core-pin.sh`), Bi (`bipe-app/core`, `core-release.yml`) | Se | candidate |
| Sign-in: the same methods on every surface, passkeys, from a registry | Se (`registry/sign-in.json`, `SIGN_IN_SURFACES_SPEC.md`), St (`CENTRAL_AUTH.md`, `KEEP.md`), Bi (`docs/identity.md`, ADR 0209) | Se | candidate |
| Deep link and passkey association files (AASA, `assetlinks.json`), pinned by a test | St (`test/assetlinks.test.ts`), Bi (`bipe-infra/compose/site/.well-known/`), Se | St | candidate |
| System surfaces: widgets, watch, App Intents, share extension, listed in a registry | Se (`registry/widgets.json`, `APP_INTENTS_BACKLOG.md`), St (`watchOS/`, `iOSShare/`), He (`watch/`, `widget/`) | Se | candidate |
| Plans and prices in a registry; RevenueCat in the apps, Stripe on the web | Se (`registry/plans.json`, ADRs 0026, 0060) | Se | candidate |
| Database migrations: numbered, checked in CI, applied before deploy | St (`check-migrations.mjs`), Se (`site/migrations/`, by hand), He (`telemetry/migrations/`) | St | candidate |

## 4. Quality gates

| Practice | Seen in | Best today | Status |
|---|---|---|---|
| One verify command (fast and full) that CI and hooks share | St (`verify-fast.sh`, `verify.sh`, `verify:changed`), Bi (`scripts/verify`) | St | **standard** ([gates](standards/gates.md)) |
| Copy lint and the humanizer pass for public text | St (`check-copy`), Se (`lint-shell-copy`, site `check-copy`) | Se | **standard** ([gates](standards/gates.md) §3) |
| Secrets scan, `SECURITY.md`, security proof | St (gitleaks, `check-security-proof`), all (`SECURITY.md`) | St | **standard** ([gates](standards/gates.md) §4) |
| Licences, notices, OSS licence screen, provenance | Bi (`bipe-app/tools/licences.mjs`, `provenance.yml`), St (`NOTICE`) | Bi | candidate |
| Docs freshness: a stale doc fails the check | St (`check-docs`, `docs-freshness`) | St | **standard** ([gates](standards/gates.md) §5) |
| Alerts: one digest per run, once a day per incident, recovered lines; PR runs never mail | St (`services/control-plane/src/ops.ts`), Bi (Magalu daily) | St | **standard** ([alerts](standards/alerts.md)) |
| Secrets setup scripts: Mac to GitHub or Cloudflare, nothing printed, release secrets in `main`-only environments | Se (`setup-testflight-secrets.sh`, `setup-beta-secrets.sh`), St and He (`setup-release-secrets.sh`), Bi (`set-apns-key.sh`, `setup-smtp.sh`) | Se | candidate |
| Release-build gate: no developer options in a release build | Bi (`bipe-app/tools/release-gate.mjs`) | Bi | candidate |
| Contact-email lint: no personal address in copy | Se (`lint-contact-email.sh`, site `check-contact-email.mjs`) | Se | candidate (joins [gates](standards/gates.md) §3) |

## 5. Release and distribution

| Practice | Seen in | Best today | Status |
|---|---|---|---|
| Changelog: one file per visible change, gates, in-app and web | all | | **standard** ([changelog](standards/changelog.md)) |
| Versioning: one version file, build number from commit count | St (`VERSION`), Bi (`version.json`), He (`host/VERSION`), Se (`stamp-version.sh`) | St | **standard** ([versioning](standards/versioning.md)) |
| Release cut: one script, rerunnable, refuses a red build | St (`cut-release.sh`, `check-release-green`), He | St | **standard** ([versioning](standards/versioning.md)) |
| Android to Google Play: one shared workflow, no stored key | Se, Bi, TP | Se (tag ships), Bi (keyless) | **standard** ([release](standards/release.md)) |
| TestFlight and Mac direct download (notarize, R2, Sparkle feed) | St, He, Se, Bi | St | candidate |
| TestFlight build age watch | St (`testflight-age.yml`) | St | **standard** ([store](standards/store.md) §9) |
| Stable signature for a Mac app installed from a checkout | Dry (`scripts/install-mac`) | Dry | **standard** ([release](standards/release.md) §3) |
| In-app updater (Sparkle) for Mac apps outside the store | St, He | He | candidate |

## 6. Store presence

| Practice | Seen in | Best today | Status |
|---|---|---|---|
| Store metadata as files, uploaded by a tool, never typed into forms | Se (studio `appstore/`, fastlane), Bi (`bipe-app/tools/asc.mjs`, `play.mjs`, `bipe-shared` app store data) | Bi | **standard** ([store](standards/store.md)) |
| App Store release with asc: record to review submission in one rerunnable script (availability, support purchase, signing, listing, privacy, leaderboards) | games (`scripts/release.sh`, `upload-build.sh`, `appstore/render.sh`) | games | **standard** ([store](standards/store.md) §11) |
| Store screenshots from UI tests, framed by a renderer | Se (`ScreenshotTests`, studio panels), Bi (`store-captures`), He (`frame_appstore_screenshots.py`) | Se | **standard** ([store](standards/store.md)) |
| Play Store graphics from the same panels | Se (`gen-playstore-assets.swift`), Bi | Se | **standard** ([store](standards/store.md)) |
| App Review access: demo account seeded by a script, review notes as files | Se (`backend/scripts/reviewer-seed.mjs`, ADR 0055), Bi (`asc.mjs external`), He (`docs/appstore.md`), St (`docs/RELEASING.md`) | Se | candidate |
| Rating prompts: unfiltered native store prompt after a satisfaction moment, client-side pacing, no sentiment gate | Se (`RatingPrompt.swift`, `RatingPrompt.kt`) | Se | **standard** ([ratings](standards/ratings.md)) |

## 7. Marketing and brand

How the house markets and sells (post formats, channels, what each network
ranks on, growth, paywalls, newsletters) is not a factory standard. It lives
in the private repo `michellzappa/playbooks` (skill `playbooks`), one set for
every brand: the factory says how the apps are built, the playbooks say how
the house grows them. A standard here links a playbook as `playbooks:<path>`
and never restates its rule.

| Practice | Seen in | Best today | Status |
|---|---|---|---|
| Marketing site: static, on Cloudflare, fed from the app repo at build | Se (`site`, Next static), Bi (`bipe-web`, Vite), St (`web/marketing`), He (GitHub Pages in `docs/`) | Se | **standard** ([site](standards/site.md)) |
| Site checks: sitemap, structured data, OG cards, search titles, Markdown twins, nav | Se (site `check-*`, `og-cards`, `md-twins`) | Se | **standard** ([site](standards/site.md)) |
| Agent access: `llms.txt`, agent-readable pages, checked | Se (`check-agent-access`), St (`llms.txt`) | Se | **standard** ([site](standards/site.md), [aeo](standards/aeo.md)) |
| Answer engine optimization: live access check, AI attribution, prompt audits, gap list | Se (`site`, `ai-traffic`, `openaeo` baseline) | Se | **standard** ([aeo](standards/aeo.md)) |
| Minis: small interactive in-app mockups on the site, from the app's registries and one cast of sample people, scripted, never scroll, also feed store captures | Bi (`bipe-web/src/sim`, `/elenco/`, `scene-captures`), St (`MiniStarlings`, tentpole minis), Se (site `task-ui` minis, `check-minis`) | Bi (data), St (player), Se (checks) | **standard** ([minis](standards/minis.md)) |
| Product shots studio: 3D device renders, bento tiles, photo composites, video loops | Se (`studio`: Blender, bento, photo, video), Bi (`scene-captures`, `store-images`), He (`compose_menubar_preview.py`) | Se | candidate |
| App icons generated from source, never hand-exported | Se (`generate-app-icons`, `dial-svg`), He (`render_icon.py`), Bi (`bipe-shared/tools/lib/gen-app-icons.mjs`) | | candidate |
| Brand assets and press kit | Se (`build-press-kit`, `sync-brand`), Bi (`brand-images`), skill `brand-asset` (Envisioning) | Se | candidate |
| Generated content images: newest image model, a monthly dollar limit kept in shared data, a model check of each image, one paid retry at most | Envisioning core (`research:images`), skill `entry-images` | Envisioning core | candidate |
| Social content: post queue, feed preview, voice per lane | Se (studio content factory) | Se | candidate (the plan: [house](standards/house.md) §3; the tooling: this row) |
| News to users: a weekly post drafted by an agent, sent on mz's yes | Bi (ADR 0296) | Bi | **standard** ([house](standards/house.md) §8) |
| Public roadmap and development activity | Se (`sync-roadmap`, changelog activity) | Se | candidate |
| Voice guide per product, plus the humanizer | Bi (`linguagem.md`), Se (`PREMIUM_LANGUAGE.md`), St | Bi | **standard** ([house](standards/house.md)) |

| Positioning, competitors, research notes and the monthly feedback synthesis in the workspace; claims follow feature status | Se (`/strategy`), Hm (`/strategy/positioning`), Bi (`compare.json`), En (`/strategy/readme`) | Se | **standard** ([house](standards/house.md)) |

## 8. Product operations

| Practice | Seen in | Best today | Status |
|---|---|---|---|
| Help center, with coverage and search checks | St (`docs/help`), Se (site `check-help-coverage`) | Se | **standard** ([site](standards/site.md) §9) |
| Feedback and support from inside the app, answered in Starlings, fix notices back to the sender | St (`docs/SUPPORT.md`, `/api/support/app-intake`), Se (`SUPPORT_SPEC.md`, ADR 0054), Bi (ADRs 0114, 0115, `bug-reports.ts`), He (GitHub issues), WERK (the shared [support service](services/support/README.md)) | Se | **standard** ([feedback](standards/feedback.md)) |
| Agent surface: an MCP connector per app, skills, directory listing | St, Se (`skills/`, connector directory), Bi (`mcp.md`) | Se | candidate |
| Telemetry, analytics and crash diagnostics: first-party, event registry, retention enforced | He (`telemetry/`), St (`ANALYTICS.md`, `MetricKitReporter`), Bi (Umami, `growth-events.json`), Se (Plausible) | He (anonymity), St (registry, crashes), Bi (retention) | **standard** ([telemetry](standards/telemetry.md)) |
| Privacy policy, terms, data register, deletion and export, data requests, store privacy answers | St (`PRIVACY.md`, `DATA_REQUESTS.md`), Se (`DELETE /v1/account`, `DATA_EXPORT_SPEC.md`), Bi (`data.json`, ADRs 0113, 0140), He, TP | Bi (register), St (procedures), Se (numbers from code) | **standard** ([privacy](standards/privacy.md)) |
| Analytics read side: agents read the site's own Search Console and Plausible data with read-only keys, aggregated, raw numbers private | En (research loop `research:demand`, `research:trending`), Se (`backend/src/admin/plausible.ts`) | En | candidate ([telemetry](standards/telemetry.md) §9) |
| Hosting: Cloudflare Workers and D1, production config checks | St (`deploy-fleet`, `check-production-config`), Se (workers) | St | candidate |
| First run: the first page says what the app is, with worked examples; a question changes the next screen | We (`WelcomeView.swift`), Se (`BETA_ONBOARDING_SPEC`), St, Bi (`onboarding.md`) | We | **standard** ([first-run](standards/first-run.md)) |
| The studio list: every app on centaur-labs.io or michellzappa.com/apps | all | | **standard** ([house](standards/house.md) §10) |
| Admin console: counts only, least privilege, behind Access | St (`docs/OPS_CONSOLE.md`, `ADMIN.md`), Se (`ADMIN_CONSOLE_SPEC.md`, ADR 0043), Bi (ADR 0027) | St | candidate |
| Data export and account exit: a versioned, lossless JSON envelope | Se (`DATA_EXPORT_SPEC.md`), St (`WORKSPACE_EXIT.md`), Bi (`lgpd-data-flows.md`) | Se | **standard** ([privacy](standards/privacy.md) §5) |
| Email: transactional mail out, inbound routing set by a script | St (`ensure-mail-routing.mjs`), Bi (`setup-smtp.sh`, ADR 0166), Se (beta invite mail) | St | candidate |
| Push notifications: APNs and FCM keys set by a script, sandbox trap written down | Bi (`set-apns-key.sh`, `setup-fcm.sh`), Se (`SEPTASK_BACKEND.md`) | Bi | candidate |

## 9. Operations

| Practice | Seen in | Best today | Status |
|---|---|---|---|
| Backups with a restore test that runs, and an inventory of what can be recovered | Bi (`bipe-infra/docs/backups.md`, `backup-restore-test.sh`), St (`OPERATIONS.md` §Backups) | Bi | **standard** ([operations](standards/operations.md) §3) |
| Outside uptime check: from another host, two failures count as down, a recovered mail | Bi (`bipe-infra/scripts/uptime-check.sh`), St (`/healthz`), Se (backend health route) | Bi | **standard** ([operations](standards/operations.md) §4) |
| Deploy from `main`, then check that the live commit matches `main` | St (`write-build-info.mjs`, hourly deploy check), Bi (`check-deploy-source.sh`), Se (`backend.yml`, `site.yml`) | St | **standard** ([operations](standards/operations.md) §5) |
| Cost watch: burn, runway, a budget gate that cron runs | Bi (`magalu-cost.sh`), St (`model_spend` alert) | Bi | **standard** ([operations](standards/operations.md) §6) |
| Runbook: one section per alert kind and its fix | St (`docs/OPERATIONS.md`), He (`docs/troubleshooting.md`), Bi (`bipe-infra` Checks sections) | St | **standard** ([operations](standards/operations.md) §7) |
| DNS records as a file in the repo | Bi (`bipe-infra/dns.md`) | Bi | **standard** ([operations](standards/operations.md) §8) |

Not seen in any app (2026-12-03): dependency update bots, CODEOWNERS, issue
templates, commit conventions, a status page, feature flags.
Only Septena has a PR template.

## The floor

[standards/floor.md](standards/floor.md) says which rows every app must meet
today, and `tools/floor.mjs` checks them.

## Order

1. Changelog (done).
2. Factory run (done).
3. Versioning and release cut (done).
4. Quality gates (done).
5. Minis (standard done; shared tools next, see docs/minis-tooling.md).
6. Store presence (standard done; a shared upload tool and renderer next).
   Product shots: one studio shared by all apps.
7. Marketing site, site checks, agent access and help center (done).
8. Feedback and support; telemetry, analytics and crash diagnostics (done).
9. Operations: backups, uptime, deploy check, cost, runbook, DNS (done).
10. Shared code: see [docs/shared-code.md](docs/shared-code.md).
11. The rest, one standard at a time.
