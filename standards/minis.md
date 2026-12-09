# Minis: the house standard (draft)

Status: draft, 2026-12-01. Not adopted. Source: Bipe (`bipe-chat/bipe-web` at
245edf9, `bipe-shared` at 415deeb), Starlings (`envisioning/starlings` at
ba4ae63e6), Septena (`septena/site` at 02d0fdd5, `septena/septena` registry,
`septena/studio` at 9ab3e50).

Each rule names the app that does it today, in brackets:
**[B]** Bipe, **[St]** Starlings, **[Se]** Septena. A rule with no app tag is
new. The "Decisions" section lists each rule where the three apps disagree,
the choice, and the reason.

Write rules for agents in ASD-STE100 technical English. This file states each
rule once. An app's `AGENTS.md` names only what is different for that app.

---

## 1. What a mini is

A **mini** is a small drawing of the app on a marketing page. It shows one
feature with sample data. It can play a short script and it can answer clicks.

- A mini draws the app. It does not run the app. It loads no account, calls no
  model, sends no message and writes no record. [B] [St] [Se]
- A mini shows one idea. A visitor understands it without the rest of the
  app. [St] (MARKETING.md, "can each mini explain its own idea")
- A mini sits on a wallpaper stage. The wallpaper marks the border between the
  demonstration and the website. Controls and the caption sit outside the
  wallpaper. [St] (`SimStage`, `WALLPAPER_STAGE`) [Se] (`WallpaperStage`)
  [B] (`Stage`, `.stage`)

Terms. Use these words and no synonyms:

| Term | Meaning |
|---|---|
| **scene** | The data for one mini: the screen states, the steps, the cast it names. |
| **step** | One named state of a scene that a visitor can select. |
| **beat** | One timed change inside the script. A step holds one or more beats. |
| **script** | The ordered beats that autoplay runs. |
| **stage** | The wallpaper frame, the control bar and the caption around a mini. |
| **cast** | The fictional people, groups and companies that scenes show. |
| **still** | A PNG capture of one step of one scene (store, share card, social, press). |
| **gallery** | The noindex page that shows every scene and every cast entry. |
| **proof frame** | The step a visitor sees without JavaScript, with reduced motion, and in a still by default. |

A mini is **not**:

- A real form or a real tool. A signup form, a price calculator or a help form
  is a page control, not a mini. Keep page controls out of the mini folder.
  (Bipe keeps `HelpForm`, `OrganisationForm`, `WaitlistForm` in `src/sim/`;
  this standard moves them.)
- A screenshot of the native app or a simulator capture. Stills come from the
  minis (section 11). [B] (MZ, 1 November 2026) [Se] (studio `AGENTS.md`:
  "composed real scenes from `site/public/scenes` only")
- A concept diagram with no app surface. A diagram may share the stage, but
  this standard covers only drawings of the app. [St] (`ConceptShowcase`)

---

## 2. Every feature has a mini

- Every feature page shows a mini. [B] (`figures` in `product.json`,
  `gen-product-doc.mjs` fails without it) [Se] (AGENTS.md: "A user-facing
  feature ships with its help page and a mini") [St] ("Show, then tell":
  a feature claim is a `Tile` with a figure)
- The feature registry names the mini by its scene id. The build fails when a
  feature has no scene id or names an unknown scene. [B]
- A planned feature also gets a mini, with the planned label (section 7). [B]
- When a feature cannot have a scene yet, open an issue on the site repo that
  names the missing model state. [Se]

---

## 3. Where the data comes from

### 3.1 Words on the drawn app come from the app

- Labels, titles, list names, settings rows, warnings and button text in a mini
  come from the app's own string catalog and registries. Never write a second
  copy in the site. [B] (`t()` over `bipe-shared/strings/`,
  `registries/settings.json`) [Se] (`lib/task-ui/registry.ts` reads
  `design/registry/*.json`, synced from the app by `sync-registry.mjs`)
- Behaviour that the app computes, the mini computes with the same reference
  code. Never write the result by hand. [B] (scam warnings from
  `scamWarningKind`, handle checks from `registries.mjs`)
- Sample data is typed by the product's own contracts, so a contract change
  fails the site build. [St] (`sample-meeting.ts` uses
  `@starlings/contracts` types)
- When the app has no string for a label yet, the site may hold it in one site
  copy file, with a comment that names the missing key. [B] (`chrome[lang].sim`)
  [Se] (`LOGBOOK_COPY` in `minis.ts`)
- No app checkout, no build. The site build fails when it cannot read the app's
  registry. It never builds from a stale committed copy. [Se]
  (`scripts/lib/app-dir.mjs`)

### 3.2 One cast

- One cast file holds every sample person, group and company. It lives in the
  repo that the app and the site share (the app repo or the shared repo), not
  in the site. [B] (`bipe-shared/product/cast.json`) [Se]
  (`septena/registry/cast/*.json`, ADR 0030)
- A scene names cast ids. It never copies a name, a photo or a task title.
  [B] (`who()` throws on an unknown id) [Se] ("A component never holds sample
  task text: take it from `useCast().set`")
- Keep four layers apart [Se] (ADR 0030):
  1. **Person**: who they are, their places, their look.
  2. **Moment**: the content this week. Dates are day offsets, never fixed
     dates.
  3. **Story** (the scene): what the feature does. It names no person's
     content.
  4. **Casting**: which person each surface shows. One table.
- Every person fits every scene. A new person needs no new scene. A new scene
  needs no new content. [Se]
- The cast follows the product's ICPs. More than half of the cast is core ICP.
  [Se]
- The cast file has a schema and content rules, and a script enforces them
  (section 12). [Se] (`scripts/registry-cast.mjs`)
- Photos and faces: when the product shows faces (chat, calls), each person has
  generated photos, kept with the cast, with the prompt recipe in the repo.
  [B] (`cast.json` `styles`, `scripts/cast.mjs`, `STYLE.md`) [St]
  (`sample-face-prompts.md`). When the product does not need faces, the cast is
  faceless and unnamed. [Se]
- A rule for photos: no text, logo, flag, club crest or known face. The face
  reads in the smallest circle the app draws. [B] (`STYLE.md`)

### 3.3 Casting on live pages

- A still is always the same person at the same fixed day and clock (9:41).
  [Se] (`SCENE_CAST`, `FIXED_TIME`)
- A live page may vary the person per visit. When it does, every mini on the
  page shows the same person for the whole visit. [Se] (`CORE_CAST`,
  `useCast`) [St] (`useSampleMeeting`, one pick per visit)
- The prerendered HTML shows the default person. A varied mini stays hidden
  until the browser draws the visit's pick, so the swap never flashes. [Se]
  (`data-cast-live="pending"`) [St] (`useVisitDrawnClass`)
- `?cast=<id>` pins a person on any page, for review. [Se]

---

## 4. Scenes are data

- A scene is data in one site registry file. One renderer draws every scene of
  a kind. [B] (`src/sim/scenes.ts` → `ScenePhone.tsx`) [Se]
  (`lib/task-ui/model.ts` → `TaskScreen`)
- A scene has a stable id, a title, and an ordered list of steps. Each step has
  a label, a caption and a hold time. [Se] (`SceneStep`)
- The scene module has no UI imports, so node tests import it. [Se]
  (`minis.ts`, `registry.ts`: "UI-free")
- Ids inside a scene stay stable across steps. A task that completes keeps its
  id and changes only its state. [Se] (WEB_DESIGN_LANGUAGE.md)
- A bespoke component is allowed only for a scene that the data model cannot
  express. Then extend the model, as the Checklist scene did, and take the
  words from the app. [Se] (`lib/task-ui/checklist.ts`)
- Each scene is isolated. One scene never changes another scene's state.
  Reset is a player action, not a product action. Never animate a task undoing
  itself to make the loop seamless. [Se] (WEB_DESIGN_LANGUAGE.md)

---

## 5. Scripted interaction

### 5.1 The player

- Use one script hook per site. Its contract [St] (`sim/use-script.ts`):
  - A script is a list of beats. A beat has `hold` (ms), an optional `target`
    (a selector inside the stage) and `apply` (state → state).
  - While a beat waits, the drawn pointer moves to its target, so the visitor
    sees where the click lands. [St]
  - The first render has no timers and no pointer, so the prerender and the
    first client render agree. [St] [B]
  - Timers clear on unmount and when the stage leaves the screen. [B]
    (`useTimers`) [St]
- Autoplay starts only when the stage is on screen (IntersectionObserver,
  threshold 0.35). It pauses when the stage leaves the screen or the document
  is hidden. [B] [St] [Se]
- Only one mini on a page autoplays at a time: the most visible one. [Se]
  (`useActiveDemo`)
- An overlay (a dialog) pauses every mini behind it. [Se]
  (`septena:demo-focus`)
- After the last beat, hold the result about 4 to 5 s, then reset to the first
  state and loop. [St] (`LOOP_REST_MS = 5000`) [Se] (WEB_DESIGN_LANGUAGE.md,
  "roughly four seconds")
- Hold each meaningful result long enough to read: about 2.2 to 4 s for a
  step, 0.7 s for the first beat. [B] (`hold()`) [Se] (step `hold` values)

### 5.2 The controls

Every mini with more than one step has one control bar above the stage [St]
(`SimBar`):

- Numbered step tabs. A tab opens its step at its last beat, so the visitor
  sees the whole step. [St] (`goTo`)
- One button that reads Pause, Play or Play from the start. It keeps the width
  of its longest label, so the bar never reflows. [St] (`SteadyLabel`)
- A one-step scene is a still: no bar. [Se]
- Controls are real buttons, reachable by keyboard, at least 40 px tall on a
  phone. [St]

### 5.3 The visitor takes over

- When the visitor clicks a control or acts in the mini, autoplay stops and the
  scene is theirs. [St] (`act`) [Se] (`jump`)
- Autoplay never acts for the human where the product waits for a human. A
  question opened by autoplay stays pending. Only the visitor's step reaches
  "Answered". [St] (attention tour, `TentpoleShowcase.test.tsx`) [Se] (a result
  does not complete the task)

### 5.4 Reduced motion and no JavaScript

- With `prefers-reduced-motion: reduce`, autoplay never starts. Step tabs and
  Play still work. Play runs the script on request. [St] [Se] [B]
- A change of the motion setting while the page is open pauses a playing
  mini. [St] [Se]
- Without JavaScript and with reduced motion, the mini shows its proof frame
  (section 1 terms). [B] ("The first render is the finished state") [Se]
  ("The initial HTML shows the final state")
- CSS animation inside a mini runs only under
  `@media (prefers-reduced-motion: no-preference)`. [B] (`.msg` rise)

---

## 6. Never scroll, never take typing, keep focus out

These rules come from Septena and are the strictest of the three. [Se]
(AGENTS.md, Conventions; `scripts/check-minis.mjs`)

- **A mini never scrolls.** Every box in a mini clips with `overflow: clip`,
  after an `overflow: hidden` fallback. Never `hidden` alone, `auto` or
  `scroll`: a `hidden` box is still a scroll container, so focus scrolls it.
  In Tailwind, use `overflow-clip` only.
- Design the scene to fit the frame. When the content does not fit on a phone,
  the frame grows (a minimum height, not a fixed height) or the scene drops
  rows. It never scrolls inside. [St] (DESIGN.md, "Simulations on phones":
  "a minimum height, not a fixed one")
- **A mini never takes typing.** Draw a text field as text. Never render
  `<input>`, `<textarea>` or `contentEditable` in a mini. A typed answer is
  sample data from the cast (`otherAnswer`). A typing effect is a script of
  beats. [Se] [St] (`typing()` beats)
- **Focus stays out of the mini.** Every button inside a mini has
  `tabIndex={-1}` and prevents focus on mouse down (`MINI_BUTTON`). Tab skips
  the mini; the control bar drives it from the keyboard. [Se]
- A mini with no click actions is `inert` with `pointer-events: none` and
  `user-select: none`. [St] (`SimWindow`) [Se] (`scene-inert`)
- A mini answers clicks with the default cursor. [Se]
- The page layout around minis (a sideways row of minis on a phone) is not a
  mini and may scroll. The lint names those selectors in an allow list. [Se]
  (`PAGE_LAYOUT`)

---

## 7. Label simulations and planned features honestly

- Every mini says it is a simulation with sample data, in visible text under
  the stage. Use one fixed sentence from the site copy file. [St] (`SimCaption`:
  "This is a simulation with sample data.") [B] (`sceneCaption`)
- The mini's accessible name also says "Sample data". [Se] (`scene-frame.tsx`)
- A planned feature says it is planned, in the caption, from the feature
  registry's status. A planned feature never reads as shipped. [B]
  (`pages.tsx`: "the status per platform first, so a planned feature never
  looks shipped"; `toolsCaption`)
- A mini shows only what ships, unless it carries the planned label. The build
  checks the cast and the feature claims against the capability registry. [Se]
  (`registry-cast.mjs` `FEATURES` must ship on iOS) [St] (`features.test.ts`:
  "stands every claim on a shipped capability")
- Under each signature mini, one scope line says where the feature works and
  what is not there yet. [St] (`TENTPOLES[].scope`)
- A preview of a client that does not exist yet (for example a web client) is
  labelled as a preview. [Se] ("Web is explicitly labelled as a design
  preview")
- Never relabel a scripted example as a live run or as measured quality. [St]
  (USE_CASES.md)

---

## 8. Privacy in sample data

- Every person, company, workspace and handle is fictional. Never a real
  person, celebrity, team member or MZ. Never a real company, bank, club or
  brand. [B] [St] [Se]
- Institutions use invented names and all-zero registry numbers (CNPJ
  `00.000.000/0001-00`). [B]
- Never show a value the product hides. Bipe hides phone numbers, so no mini
  shows one. [B] (ADR 0015) Each app lists its hidden values in its
  `AGENTS.md`, and the privacy check reads that list (section 12).
- No illness, debt, legal matter or other sensitive life detail in sample
  content. [Se] (ADR 0030; `CLICHES` list)
- No sample-data clichés (lorem, Acme, John Doe, "sync with", "Q3 deck"). [Se]
- No real person's face. Generated faces are of people who do not exist, and
  the repo records the generator and the licence. [St] (DESIGN.md, sample
  faces) [B] (`STYLE.md`)
- People in a still never read as a testimonial. [Se] (ADR 0030)
- A share card uses only static text. Never an invite code or a handle from a
  URL. [B]
- The capture tool blocks analytics URLs and makes no network request outside
  loopback. [Se] (`Network.setBlockedURLs`)

---

## 9. Theming and dark mode

- A mini uses the app's tokens, generated from the app's token registry. Never a
  literal colour. [B] (`--bipe-*` from `design/tokens.json`) [Se]
  (`design/task-tokens.json` → `components/task-ui/tokens.css`) [St]
  (Starlings tokens in `house.css`)
- A live mini follows the site's appearance (light or dark). [St] [Se] [B]
- A requested appearance is explicit. Scope the light and dark values on the
  mini, so the compiler cannot substitute the system appearance. A check fails
  when the light and dark stills of a step are the same image. [Se]
  (`check-scenes.mjs`, "Appearance variants must differ")
- The mini draws the app's own accent buttons as the app draws them, with the
  site's shared button component, inside the inert figure. The site's accent
  budget does not apply to the drawing of the app. [St] (DESIGN.md)
- A palette or accent override for stills swaps the token ramp, not single
  colours. [B] (`themeCss(palette)`) [Se] (`SCENE_ACCENT`)

---

## 10. Localization

- Every locale the site serves gets every mini. The drawn app uses the app's
  strings for that locale. [B] (`t(lang, …)`) [Se] (`tRegistry`)
- Sample content is written by a person in each locale. Never a machine
  translation and never the source text with a gloss. [B] (`scenes.ts`: "the
  English page shows a plain English translation, never the Portuguese with a
  gloss") [Se] (ADR 0030: "another language gets a person of its own")
- Store stills come from the gallery page of that locale. [B]
  (`PAGE_FOR`: `/elenco/` → pt-BR, `/en/elenco/` → en-US)
- Behaviour computed from text (scam detection) runs on the source-locale text,
  so every locale shows the same result. [B]
- A site that serves one locale says so in its `AGENTS.md`. [St] ("The site is
  English only")

---

## 11. One scene source for site, store, social and press

- The minis on the site are the only source for stills. Store panels, share
  cards, social images and the press kit read the stills. No simulator capture
  and no second drawing. [B] [Se]
- One capture tool drives the installed Google Chrome over the DevTools
  protocol with Node built-ins. No browser package. [B]
  (`scripts/scene-captures.mjs`) [Se] (`scripts/capture-scenes.mjs`)
- The tool serves the built site from loopback, emulates reduced motion, sets a
  transparent background, waits for fonts and two animation frames, then
  captures the screen element. [Se]
- For each still it writes a PNG and an `elements.json` (stable element ids,
  labels and frames in logical points), so store callouts and video focus
  anchor on elements, never on hard-coded coordinates. [B] [Se]
- It writes one `manifest.json`: fixture revision, clock, input hash, source
  revision, browser version, scale, and per still the key, size and SHA-256.
  [Se]
- It keeps a committed PNG whose pixels did not change, so a recapture commits
  only the stills that look different. [Se] (`samePixels`)
- It fails on a missing scene, a clipped fixed control, a horizontal overflow,
  an empty element list or any browser exception. [Se]
- The stills are committed. The site build only reads them, so CI needs no
  browser. [B] [Se]
- The still key is `<scene>/<layout>/<appearance>/<step>`. [Se]
- Store, share and promotional images are light only. [Se] (MZ, 24 November
  2026, `PROMO_APPEARANCES`) The site gallery shows both appearances.
- Store panels take their text from the listing file, never from the panel
  builder. [B] (`appstore.md`)

---

## 12. Checks that enforce this standard

Each site runs these in its build. A failure stops the build.

| Check | What it fails on | Today |
|---|---|---|
| **minis lint** | Overflow other than clip; text fields in a mini; a mini button without the no-focus props; Tailwind `overflow-auto/scroll/hidden` in a mini | [Se] `check-minis.mjs` (prebuild) |
| **scene manifest** | Input hash changed and stills not recaptured; missing or extra variant; PNG signature, size or hash wrong; element outside the screen; light equals dark | [Se] `check-scenes.mjs` + `scene-inputs.mjs` |
| **scene model tests** | A scene shows a list the app registry does not define; ids change across steps; an invalid route exports a fallback; autoplay answers for the human | [Se] `scenes.test.mjs` [St] `TentpoleShowcase.test.tsx` |
| **cast check** | Schema; unknown keys; duplicate ids, names or looks; unknown places; clichés; length limits; core-ICP share; features that do not ship | [Se] `registry-cast.mjs` (in the app's `gen-registries.mjs --check`) |
| **no sample text in components** | A name, photo path or sample line literal outside the cast | [Se] `scenes.test.mjs` (old lines); [B] `who()` throws on unknown id |
| **feature has a mini** | A feature with no scene id, or an unknown scene id | [B] `gen-product-doc.mjs` (`figures` required) |
| **claims ship** | A mini or claim on a capability that is not shipped and not labelled planned | [St] `features.test.ts` [Se] `registry-cast.mjs`, `check-help-coverage.mjs` |
| **privacy** | A hidden value pattern (phone number, e-mail, real registry number) in cast or scenes | none: new |
| **gallery coverage** | A scene or cast entry missing from the gallery | [B] [Se] by construction (the gallery maps over the registry) |

---

## 13. Performance budget

None of the three sites sets a budget today. These rules are new. The numbers
are first proposals; measure each site before you adopt them.

- The prerendered HTML holds the proof frame. A mini needs no JavaScript to
  show its point. [B] [Se]
- Mini code hydrates as an island, or loads when the stage nears the viewport.
  [B] (`Island`) [St] (`CallsShowcase` mounts in `#sim-calls` near the
  viewport, its code loads separately)
- A mini makes no network request. Fonts and images are local. [Se]
- No layout shift. The caption keeps the height of its longest text. A button
  keeps the width of its longest label. [St] (`SimCaption`, `SteadyLabel`)
- One autoplay per page (section 5.1). [Se]
- Images: cast photos at 256 px JPEG [B]; faces at 800 px WebP [St]; wallpapers
  at 1600 px WebP, 14 to 21 KB [St]. Share cards stay under 300 KB (WhatsApp
  preview limit) [B] [Se].
- Proposed: each mini's own script at most 15 KB gzip, the shared player and
  renderer counted once per page. Proposed: total wallpaper and cast images on
  one page at most 150 KB.

---

## 14. Accessibility

- The drawn app is an illustration. Wrap it in `inert` (or `aria-hidden` when
  it has no interactive part) and give the stage a short accessible name that
  says what it shows and "Sample data". [Se] (`role="img"`, `aria-label`) [St]
  (`role="group"`, "Simulated Starlings window") [B] (`aria-hidden` phone)
- No fake focusable controls inside the drawing. The control bar is the only
  keyboard path. [Se] [St]
- The caption is announced (`aria-live="polite"`) only after the visitor steers
  the mini. While autoplay runs by itself, it is silent. [St] (`steered`)
- The step tabs have an accessible group name. Each tab's name is its label.
  [St] [Se]
- Contrast: text in the drawing meets the app's own contrast rules. Text never
  sits on the wallpaper; it sits on an opaque inner surface. [St]
- Tap targets in the control bar are at least 40 px tall on a phone. [St]

---

## 15. The gallery page

- Every site has one gallery page, noindex and out of the sitemap. [B]
  (`/elenco/`, `/en/elenco/`) [Se] (`/scenes/`, `/scenes/cast`)
- It shows every cast entry with its id, trust or look, and one line about the
  person. [B]
- It shows every scene, by id, in every layout and both appearances, with a
  link to each step and a download link for each still. [Se]
- It shows every mini that is not a phone scene (figures, sims) by id. [B]
- It maps over the registries, so a new scene or person appears with no edit.
  [B] [Se]
- It has one playback example. [Se]
- The capture tool reads the gallery (or the per-step routes), never a
  marketing page. [B] [Se]
- One line at the top says the people are fictional and where the data lives.
  [B]

---

## 16. Workflow for a new app

1. Put the cast file in the shared or app repo, with its check (section 12).
2. Put the scene registry and one renderer in the site. Read strings and
   registries from the app.
3. Use the shared player and control bar (section 5).
4. Add the minis lint to the prebuild.
5. Add the gallery page.
6. Add the capture tool and the scene manifest check. Commit the stills.
7. Point the store panel and share card builders at the stills.
8. Record in the site's `AGENTS.md` only what differs from this standard.

---

## Decisions

Where the three apps disagree, this standard picks one way.

1. **Interactive or inert drawing.** Septena minis answer clicks; Starlings
   draws an inert window that only the bar steers; Bipe mixes both.
   **Choice:** the mini may answer clicks (pointer only), with focus kept out
   and the bar as the keyboard path (Septena). A mini without click actions is
   inert (Starlings). **Reason:** clicking the drawn app is the strongest proof
   of a feature, and Septena's `MINI_BUTTON` rule removes the focus and scroll
   problems that made Starlings choose inert.

2. **Scroll inside the mini.** Starlings scrolls inside the window on phones
   (`SimStage` `overflow-y-auto`, several `TentpoleScenes` panels); Bipe's
   `BusinessMinis.css` scrolls; Septena never scrolls. **Choice:** never scroll
   (Septena). **Reason:** a scroll box inside a scrolling page traps touch on
   phones, and focus inside a `hidden` box scrolls it. Starlings' own
   DESIGN.md already asks for a window that grows rather than scrolls; its
   code disagrees with its doc.

3. **Text fields in a mini.** Bipe `BusinessMinis` renders `<input>`; the
   Septena showcase once let a visitor type "Other". **Choice:** no text fields
   (Septena). Typing is a script of beats (Starlings `typing()`). **Reason:** a
   field takes focus, opens the phone keyboard and scrolls the page.

4. **Proof frame.** Bipe and Septena render the finished state first;
   Starlings renders the initial state. **Choice:** the proof frame is the last
   state that autoplay reaches (Bipe, Septena). For a scene where autoplay
   stops before the human acts (Starlings attention), that stop is the proof
   frame. **Reason:** a visitor without JavaScript or with reduced motion must
   see the point of the feature, not its empty start.

5. **Visible caption.** Septena hides captions (`sr-only`, "the demo speaks for
   itself"); Starlings and Bipe show them. **Choice:** visible caption with a
   fixed simulation line, at a fixed height (Starlings). **Reason:** the
   caption carries the honesty label and the step's meaning; reserved height
   removes the layout shift that made Septena hide it.
   **Septena differs** (mz, 2026-12-09): no visible caption; the demo speaks
   for itself, and `aria-label` carries "Sample data".

6. **Controls.** Bipe has one play/pause corner button and no steps; Septena
   has step buttons plus Play/Pause and Restart; Starlings has numbered step
   tabs and one steady-width button. **Choice:** Starlings `SimBar`.
   **Reason:** one button never reflows, and step tabs let a reader jump.
   **Septena differs** (mz, 2026-12-09): step dots with play and restart,
   no numbered tabs and no step names.

7. **Autoplay coordination.** Bipe and Starlings let each visible mini play;
   Septena plays only the most visible. **Choice:** one at a time (Septena).
   **Reason:** two moving minis compete for attention and CPU.

8. **Where the cast lives.** Bipe and Septena keep it in the shared or app
   repo as JSON; Starlings keeps pools in site code (`sample-meeting.ts`).
   **Choice:** JSON in the shared or app repo, with a check (Septena's
   validator, Bipe's location). **Reason:** the native demo seed and the store
   read the same people, and a JSON file can be checked by any tool.

9. **Faces and names.** Bipe and Starlings show named people with generated
   photos; Septena's people are unnamed and faceless. **Choice:** the product
   decides. A product whose screens show people (chat, calls) has faces; a
   product whose screens show the user's own content (tasks) does not.
   **Reason:** a mini must look like the real app.

10. **Per-visit variation.** Septena and Starlings vary the cast per visit;
    Bipe is fixed. **Choice:** allowed, with one person per visit for every
    mini, the default in the HTML, and no visible swap. Stills are always fixed.
    **Reason:** variety shows the product fits many lives; fixed stills keep
    store images reviewable.

11. **Localization of sample content.** Septena: a person of their own per
    language; Bipe: the same scene with a per-line `{pt, en}` pair. **Choice:**
    both are allowed; the rule is "written by a person in that locale, never a
    gloss". **Reason:** the Bipe cast is Brazilian and fits both markets; the
    Septena cast is per market. Note: Bipe's `cast` skill still says "pt-BR
    text plus a gloss in brackets"; `scenes.ts` says the opposite. The skill is
    stale.

12. **Appearance of stills.** Septena captures light and dark for the gallery
    and keeps promotional images light only; Bipe captures light only.
    **Choice:** capture both for the gallery and the site; store, share and
    promo images are light only (Septena, MZ 24 November 2026). **Reason:** the
    gallery must show that dark works; store images need one look.

13. **Planned label source.** Bipe writes the planned status into the caption
    from the feature registry; Starlings writes a hand-authored scope line;
    Septena keeps planned features out of minis. **Choice:** the caption takes
    the status from the feature registry (Bipe), and a scope line is allowed on
    signature minis (Starlings). **Reason:** a status that comes from the
    registry cannot drift from the product.

14. **Capture tool base.** Both Bipe and Septena drive Chrome over CDP.
    Bipe imports `@resvg/resvg-js`; Septena uses Node built-ins only and adds
    the manifest, input hash and pixel keep. **Choice:** Septena's tool as the
    base, with Bipe's palette theming and locale pages as options. **Reason:**
    zero dependencies and a manifest that the build can check.
