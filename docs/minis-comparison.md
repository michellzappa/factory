# Minis: Bipe, Starlings and Septena compared (draft)

Read at: Bipe `bipe-web` 245edf9 and `bipe-shared` 415deeb; Starlings
`starlings` ba4ae63e6; Septena `site` 02d0fdd5, `septena` origin/main,
`studio` 9ab3e50. Paths are relative to each repo. "None" means I found no
code or doc for the practice.

## Practice by app

| Practice | Bipe (`bipe-web`) | Starlings (`starlings`) | Septena (`septena/site`) |
|---|---|---|---|
| Scene data | `src/sim/scenes.ts` (`scenes`, `SIMS`, typed `Scene` union) | Scripts in `web/marketing/src/sim/TentpoleScenes.tsx` (`SCENE_SCRIPTS`); copy in `features.tsx` (`TENTPOLES`); drawing hand-written in each sim | `lib/task-ui/model.ts` (`Scene`, `SceneStep`), builders in `lib/task-ui/minis.ts`, `checklist.ts` |
| One renderer | `src/sim/ScenePhone.tsx`; `Figure.tsx` switches sims | `SimStage` + `SimWindow` frame; each scene draws its own parts | `components/task-ui/task-screen.tsx` (`TaskScreen`) for phone, Mac, web |
| App strings in the mini | `t()` over `bipe-shared/strings/`; `registries/settings.json` | Site `t()` (`@shared/i18n`); drawn labels in `MiniStarlings.tsx` are literals | `lib/task-ui/registry.ts` over `design/registry/*.json` (synced by `scripts/sync-registry.mjs`) |
| App logic in the mini | Scam and handle results from `bipe-shared/tools/lib/registries.mjs` | Sample data typed by `@starlings/contracts` | Lists, order, visibility from registry; `scenes.test.mjs` asserts them |
| Cast file | `bipe-shared/product/cast.json` (people, groups, institutions, bots, photo prompts) | `sim/sample-meeting.ts` (`SAMPLE_PEOPLE`, `SAMPLE_WORKSPACES`, `SAMPLE_CALLS`), `sample-workspace.ts`, `sample-threads.ts` | `septena/registry/cast/*.json` → `design/cast/`; `lib/task-ui/cast.ts`, `casting.ts` |
| Cast rules doc | `src/cast/STYLE.md`; skill `.claude/skills/cast/SKILL.md` | `docs/DESIGN.md` (Sample meetings, Sample faces); `sim/sample-face-prompts.md` | `septena/docs/adr/0030-a-cast-of-people-for-marketing-screens.md`; site `AGENTS.md` "Cast" |
| Cast check | None for the schema; `who()` throws on unknown id; `tools/lib/store-captures.mjs` checks store ids | `sim/sample-pools.test.ts` (pool sizes, unique ids, face files exist) | `septena/scripts/registry-cast.mjs` (schema, content rules, clichés, ICP share, shipping features) |
| Faces | Generated photos `src/cast/photos/<id>.jpg` 256 px, `scripts/cast.mjs` | Generated `web/marketing/faces/<id>.webp` + `-phone.webp` | None (faceless, unnamed) |
| Casting per visit | Fixed | One pick per visit (`useSampleMeeting`, `useVisitDrawnClass`) | One core-ICP person per visit (`CORE_CAST`, `useCast`, `data-cast-live`); `?cast=` pin; `pageCast` |
| Player hook | `src/sim/use-script.ts` (beat counter, loop) | `sim/use-script.ts` (beats with `target`, pointer, `act`, `goTo`, `resumable`, `steered`) | `components/scenes/task-story.tsx` (inline timers) + `use-active-demo.ts` |
| Controls | One play/pause corner button (`Stage.tsx`) | `SimBar`: numbered step tabs + one steady-width Pause/Play/Play from the start | Step buttons + Play/Pause + Restart (`task-story.tsx`) |
| Autoplay start | On screen (0.35), not with reduced motion | On screen (0.35), not with reduced motion; Play overrides | Most visible demo only (`useActiveDemo`), not with reduced motion; pauses under overlay |
| Proof frame (first render) | Finished state | Initial state | Final state (WEB_DESIGN_LANGUAGE.md); `TaskStory` starts mid-story |
| Never auto-answer | n/a | Yes: attention tour stops at Opened (`TentpoleShowcase.test.tsx`) | Yes: result does not complete the task (`scenes.test.mjs`) |
| Never scroll | No: `BusinessMinis.css` `overflow-y: auto` x3 | No: `SimStage.tsx` `overflow-y-auto`; `TentpoleScenes.tsx`, `ThreadsSim.tsx`, `ProposalSim.tsx` scroll | Yes: `check-minis.mjs` |
| Never take typing | No: `BusinessMinis.tsx` renders `<input>` (lines 165, 194) | Yes in practice (inert window, `typing()` beats); not checked | Yes: `check-minis.mjs` |
| Focus rule | None | Window `inert`, `pointer-events-none` (`SimWindow.tsx`); buttons `tabIndex={-1}` (DESIGN.md) | `MINI_BUTTON` (`components/task-ui/mini-button.ts`), checked |
| Wallpaper stage | `.stage` (`Stage.tsx`) | `WALLPAPER_STAGE`, daypart wallpapers (DESIGN.md) | `components/wallpaper-stage.tsx` |
| Simulation label | Visible caption (`chrome.sceneCaption`, `biz` "illustration") | Visible fixed line in `SimCaption` + scope line | `aria-label` "Sample data" (`scene-frame.tsx`); visible only in hero, promo shot, agent minis |
| Planned label | Caption takes per-platform status from `product.json` (`pages.tsx` l.187); `toolsCaption` | `scope` line per tentpole; `features.test.ts` claims must ship | Planned kept out (WEB_DESIGN_LANGUAGE.md l.128); cast features must ship (`registry-cast.mjs`) |
| Privacy rules | No phone numbers (ADR 0015), fictional, all-zero CNPJ (`STYLE.md`) | Fictional people, companies, workspaces; generated faces | Unnamed, faceless, no illness, debt, real company, clichés (ADR 0030) |
| Privacy check | None automated | None automated | Clichés regex only (`registry-cast.mjs`) |
| Tokens | `--bipe-*` from `bipe-shared/design/tokens.json` (`vite.config.ts`) | `house.css`, app tokens | `design/task-tokens.json` → `components/task-ui/tokens.css` (`task-tokens.mjs --check`) |
| Dark mode | Site follows system; stills light only | Dark default, follows site | Explicit light/dark per variant; check light ≠ dark |
| Localization | pt + en per route; `Text = {pt, en}` per line | English only (paused) | `castForLocale`, `tRegistry`; a person per language |
| Feature has a mini | Yes: `figures` required (`gen-product-doc.mjs`) | Doc rule ("Show, then tell"); `features.test.ts` checks glances draw | Doc rule (AGENTS.md, 28 Nov 2026); not checked |
| Gallery | `/elenco/`, `/en/elenco/` (`CastPage` in `src/pages.tsx`) | None (only `/brand/og` for cards) | `/scenes/` (`scene-gallery.tsx`), `/scenes/cast` (`cast-gallery.tsx`), per-step routes |
| Capture tool | `scripts/scene-captures.mjs` (CDP, built-in WebSocket; imports `@resvg/resvg-js`) | None | `scripts/capture-scenes.mjs` (CDP, Node built-ins only) |
| Capture output | `appstore/raw/iphone69/light/<locale>/<slug>@<palette>.png` + `.elements.json` | n/a | `public/scenes/<scene>/<layout>/<appearance>/<step>.png` + `.elements.json` + `manifest.json` |
| Capture freshness check | None (manual rerun rule in AGENTS.md) | n/a | `check-scenes.mjs` + `scripts/lib/scene-inputs.mjs` (input hash) |
| Stills feed | Store (iPhone, Play, ASC header), Instagram (`store-images.mjs`, `brand-images.mjs`) | n/a (share cards in `og/card.tsx`, no scene) | Share cards (`og-cards.mjs`), promo, press kit, App Store (`studio/appstore/export-scenes.mjs`), video focus (studio) |
| Minis lint | None | None | `scripts/check-minis.mjs` (prebuild) |
| Lazy load | Islands (`src/island-registry.tsx`) | `CallsShowcase` mounts near viewport | Next.js client components; no lazy rule |
| Performance budget | Share card < 300 KB | Wallpaper WebP 14–21 KB | Share card < 300 KB |

## Gaps per app against the draft standard

### Bipe

1. **Minis scroll and take typing.** `src/sim/BusinessMinis.css` uses
   `overflow-y: auto` (three boxes) and `BusinessMinis.tsx` renders two
   `<input>` fields. Draw the note as text, script the typing, clip the boxes.
2. **No minis lint.** Add the shared `minis-lint` to `pnpm build`.
3. **No focus rule.** The 11 buttons inside `BusinessMinis.tsx` have no
   `tabIndex`, so Tab and a click move focus into the mini.
   Add the no-focus props and keep the keyboard path on a control bar.
4. **Controls.** `Stage.tsx` has only a play/pause corner button. Adopt the
   step tabs and the steady-width Pause/Play/Play from the start button.
5. **One autoplay at a time.** Each `Stage` plays when visible. Add the
   most-visible rule.
6. **No capture freshness check.** `scene-captures.mjs` writes no manifest and
   no input hash, so a changed scene ships with an old store still. Add the
   manifest and the build check.
7. **Capture tool has a dependency.** `scene-captures.mjs` imports
   `@resvg/resvg-js`. Move the resvg step to the store builder, or use the
   shared CDP driver.
8. **No cast schema check.** `bipe-shared/product/cast.json` has no validator.
   Add the cast check (schema, unique ids and handles, trust values, photo
   style mix, no `+55`, all-zero CNPJ).
9. **No privacy check.** The no-phone-number rule is only in docs. Add the
   privacy check over `cast.json` and `scenes.ts`.
10. **Stills are light only.** The gallery does not show dark. Capture dark for
    the gallery (store stays light).
11. **Page controls live in `src/sim/`.** Move `HelpForm`, `OrganisationForm`,
    `WaitlistForm`, `PriceCalculator`, `GovCalculator` out of the minis folder,
    so the lint can cover all of `src/sim/`.
12. **Stale skill.** `.claude/skills/cast/SKILL.md` step 6 says "pt-BR text
    plus a gloss in brackets"; `scenes.ts` forbids a gloss. Fix the skill.

### Starlings

1. **No cast file.** People, workspaces, calls and agent names are pools in
   `web/marketing/src/sim/sample-meeting.ts`. Move them to a JSON cast in the
   shared contracts package (or the app's registry), with a cast check.
2. **No scene registry.** Scripts live in `TentpoleScenes.tsx` and copy in
   `features.tsx`; `MiniStarlings.tsx` draws literals. Move scene data to one
   UI-free file and take drawn labels from the app's string catalog.
3. **Minis scroll.** `SimStage.tsx` (`overflow-y-auto` in the window) and
   panels in `TentpoleScenes.tsx`, `ThreadsSim.tsx`, `ProposalSim.tsx`. Clip
   them; let the window grow, as DESIGN.md "Simulations on phones" already
   says.
4. **No minis lint.** Add it to `pnpm build:marketing`.
5. **No gallery.** Add a noindex gallery of every scene, step and cast entry.
6. **No stills pipeline.** Share cards (`og/card.tsx`) show a title on a window,
   not the product. Add the CDP capture tool and feed share cards (and any
   future store panels) from stills.
7. **Proof frame is the initial state.** `useScript` first renders `initial`.
   Render the last state that autoplay reaches, so no-JS and reduced-motion
   readers see the point.
8. **One autoplay at a time.** Add the most-visible rule to `useScript`.
9. **No planned label from the registry.** The `scope` line is hand-written.
   Take planned status from `packages/contracts/src/capabilities.ts`.
10. **No privacy check.** Add it over the cast.
11. **Localization paused.** Allowed; record that minis follow when the site
    adds a locale.

### Septena

1. **No visible simulation label on story minis.** Kept: Septena's
   difference (mz, 2026-12-09, septena/site#192). `task-story.tsx` shows no
   caption; `aria-label` says "Sample data". The demo speaks for itself.
2. **Controls.** Kept: Septena's difference (mz, 2026-12-09,
   septena/site#192). Step dots instead of numbered tabs or step names, with
   play and restart (`StoryDots`, septena/site `AGENTS.md`).
3. **"Feature has a mini" is not checked.** Add a check that each shipped
   capability with a help page names a scene id that exists in `SCENES`.
4. **Planned label.** Planned features are kept out; when a planned feature
   gets a mini, take its status from `registry/capabilities.json` into the
   caption.
5. **Proof frame in `TaskStory`.** It starts at step 0 (or 2 for agent plays);
   the doc says the HTML shows the final state. Align the code with the doc.
6. **Pointer cue.** No drawn pointer before a scripted click. Add Starlings'
   `target` beat and pointer.
7. **No privacy check beyond clichés.** Add the shared privacy check.
8. **Lazy load.** Story minis hydrate with the page. Load mini code near the
   viewport.
9. **Native demo seed and 3D studio** still hold their own sample copies (ADR
   0030, Consequences). Point them at the cast.
10. **Package manager.** The site docs use `npm run`; house default is pnpm.
    Out of scope for minis; listed for the record.
