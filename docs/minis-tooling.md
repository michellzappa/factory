# Minis: shared tools for michellzappa/factory (draft)

The factory repo rules apply (`factory/AGENTS.md`): Node built-ins only, no
dependencies, one tool per file in `tools/`, tests in `tests/*.test.mjs`, and
`tools/sync.mjs` vendors each tool into `vendor/factory/` of an app repo. Each
app sets its own rules in a config file, as the changelog tool does with
`changelog/config.json`.

Each tool below names the existing script that is the best base, and what
changes to make it general.

## 1. `minis-lint.mjs`: the never-scroll, never-type, focus lint

- **Base:** Septena `site/scripts/check-minis.mjs`. It is already Node
  built-ins only and about 60 lines.
- **What it checks:** in the CSS files of the mini folders, any `overflow`,
  `overflow-x` or `overflow-y` of `auto` or `scroll`, and `hidden` without
  `overflow: clip` on the next declaration; in TSX/JSX files, `<input`,
  `<textarea`, `contentEditable`, Tailwind `overflow-(x-|y-)?(auto|scroll|hidden)`;
  in the mini button folder, a `<button` without the no-focus spread.
- **Make it general:** move the constants to `minis.config.json` in the app:
  `{ "css": [...dirs], "tsx": [...dirs], "buttonDirs": [...], "buttonSpread": "MINI_BUTTON", "pageLayoutSelectors": [...], "pageFiles": [...] }`.
  Add a per-line allow comment (`minis-lint:allow <rule> <reason>`), as Septena's
  copy check does. Add a `--json` output for CI annotations.
- **Known limits:** regex parsing of CSS and JSX. It misses overflow set in
  inline `style={{ overflow: ... }}` and in CSS-in-JS. Add a check for
  `overflow` inside `style={{` as a second regex.
- **First adopters:** Bipe (fails today on `BusinessMinis.css`,
  `BusinessMinis.tsx`), Starlings (fails today on `SimStage.tsx`,
  `TentpoleScenes.tsx`, `ThreadsSim.tsx`, `ProposalSim.tsx`).

## 2. `scene-capture.mjs`: the CDP capture driver

- **Base:** Septena `site/scripts/capture-scenes.mjs`. Node built-ins only
  (`node:http` server, global `WebSocket`, `child_process` Chrome). It has the
  manifest, input hash, pixel-equal keep, analytics block, reduced-motion
  emulation, transparent background, clip and overflow checks, and browser
  exception check.
- **Take from Bipe `scripts/scene-captures.mjs`:** the palette theming
  (`themeCss`, token ramp swap), the locale-to-page map (`PAGE_FOR`), and the
  CSS override that hides parts the store panel draws itself (status bar, home
  indicator). Leave out its `@resvg/resvg-js` import: that belongs in the store
  builder, not in the driver.
- **Make it general:** split in two files.
  - `tools/cdp.mjs`: start installed Chrome (`CHROME` env, macOS default path),
    read the DevTools endpoint from stderr, a small `send(method, params,
    sessionId)` client with timeouts, a loopback static server for a build
    folder, `samePixels(a, b)` in the page, clean-up of the temp profile.
    Best base for this file: Septena `site/scripts/lib/chrome.mjs` (already a
    shared module, built-ins only; `og-cards.mjs` uses it). Today there are at
    least four copies of this driver: that file, the Septena app repo's
    `appstore/chrome.mjs`, Septena `capture-scenes.mjs` (inline), and Bipe
    `scene-captures.mjs` (inline).
  - `tools/scene-capture.mjs`: read `scenes.config.json`
    `{ "dist": "out", "url": "/scenes/{key}/", "root": "[data-capture-root]", "element": "[data-element]", "keys": "<module that exports the key list>", "sizes": {layout: {width, height}}, "scale": 2, "output": "public/scenes", "inputs": [...paths], "blockUrls": [...], "hideCss": "..." }`.
    Write `<key>.png`, `<key>.elements.json` and `manifest.json` in Septena's
    shape.
- **Keys from the app:** the app exports the key list from a UI-free module
  (Septena `SCENES` × `LAYOUTS` × `APPEARANCES` × steps; Bipe `SCENE_FOR` ×
  palettes × locales). The tool imports it with `node --experimental-strip-types`
  or a `.mjs` export; it does not know scene shapes.
- **Element manifest shape:** keep one shape for both apps:
  `{ key, width, height, elements: [{ id, label, frame: [x, y, w, h] }] }`.
  Bipe today writes `type` codes in the app UI-test shape; keep `type` as an
  optional field so its callouts still read it.

## 3. `scene-manifest-check.mjs`: the freshness and integrity check

- **Base:** Septena `site/scripts/check-scenes.mjs` +
  `scripts/lib/scene-inputs.mjs`.
- **What it checks:** the input hash matches the current inputs; every
  expected key is present once; PNG signature, pixel size and SHA-256 match;
  element files match their hash, have unique ids and lie inside the screen;
  light and dark variants of one key differ; optional layout pairs differ.
- **Make it general:** read the same `scenes.config.json` as the capture tool.
  Take the input path list from config. Make the "variants must differ" pairs a
  config list (`[["light","dark"], ["mac","web"]]`).
- **Why it matters:** it is the only check that stops a store still from going
  stale. Bipe has none today.

## 4. `cast-check.mjs`: the cast schema and content check

- **Base:** Septena `septena/scripts/registry-cast.mjs` (`validateCast`). It is
  Node built-ins only and takes `assert` as an argument, so it already runs
  inside another generator.
- **Split it:** a general core and an app rule file.
  - Core (factory): required and optional keys per object (from a small JSON
    schema subset: `required`, `optional`, `type`, `enum`, `min`, `maxLength`,
    `pattern`); unique values across the cast (ids, names, handles, look
    pairs); references between objects (a project's area exists, a scene's
    person exists); a clichés regex; a privacy regex list (phone numbers,
    e-mail addresses, non-zero registry numbers); "this feature ships" against
    a capability file.
  - App rules (in the app): the shape of a moment, the ICP share rule, photo
    style mix, trust values.
- **Config:** `cast.config.json`
  `{ "files": "registry/cast/*.json" | "product/cast.json#cast", "schema": "cast.schema.json", "unique": [...paths], "privacy": ["phone", "email", "cnpj-nonzero"], "cliches": "...", "capabilities": { "file": "...", "path": "...", "ships": [...] }, "rules": "scripts/cast-rules.mjs" }`.
- **First adopters:** Bipe (no cast check today), Starlings (after the cast
  moves to JSON).

## 5. `privacy-scan.mjs`: hidden values in sample data

- **Base:** none. New, small. It can reuse the regex list of `cast-check.mjs`.
- **What it checks:** scene files and cast files for patterns the product hides
  or the house bans: Brazilian and international phone numbers (`+55`,
  `(11) 9xxxx-xxxx`), e-mail addresses outside a sample domain, non-zero
  CNPJ/CPF, URLs of real companies from a deny list, names of team members from
  a deny list kept outside the repo.
- **Config:** a pattern list and an allow list per app.
- **Note:** it can be one mode of `cast-check.mjs` instead of a separate tool.

## 6. `feature-minis-check.mjs`: every feature has a mini

- **Base:** Bipe `gen-product-doc.mjs` (bipe-shared) `figures` requirement;
  Starlings `web/marketing/src/features.test.ts` (claims stand on shipped
  capabilities).
- **What it checks:** each feature in the feature or capability registry names
  a scene id; the scene id exists in the scene key list; a feature whose status
  is not shipped has the planned label in its caption source.
- **Config:** paths to the feature registry, the key field, the status field,
  and the scene key module.
- **Note:** this one depends most on each app's registry shape. Build it last.

## 7. Not a tool: the player and the control bar

The script hook (Starlings `sim/use-script.ts`), the control bar (Starlings
`SimBar`, `SimCaption`, `SteadyLabel`) and the most-visible rule (Septena
`use-active-demo.ts`) are React code, not Node tools. The factory takes no
dependencies, and each site has its own UI kit. Keep them as a reference
implementation in `factory/standards/minis/` (copied, not vendored), and let
each site keep its own copy. Revisit when a second site needs the same hook
and the same UI kit.

## Order

1. `minis-lint.mjs`: smallest, and it fails Bipe and Starlings today.
2. `cdp.mjs` + `scene-capture.mjs` + `scene-manifest-check.mjs`: one change,
   because the check reads the manifest the capture writes.
3. `cast-check.mjs` (with the privacy mode).
4. `feature-minis-check.mjs`.
