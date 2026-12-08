# AGENTS.md

This repo holds the house standards for the software factory and the tools
that enforce them. Read [README.md](README.md) first.

**To do a factory run, read [RUN.md](RUN.md) and do its steps.** It works for
any harness (Claude Code, pi, Codex, a cloud agent) with only a shell, git
and `gh`.

- Standards are rules for agents. Write them in ASD-STE100 Simplified
  Technical English: active voice, one idea per sentence, the same word for
  the same thing.
- State a rule once, here. A target playbook (`targets/`) holds only what is
  different for that app. Never copy a rule from `standards/` into a target.
- Tools use Node built-ins only. No dependencies. `lib/*.ts` uses Web Crypto
  and `fetch` only, no imports, no Zod (docs/shared-code.md §3).
- Logic that two apps need lives once: here or in HouseKit. Read
  docs/shared-code.md before you write a helper.
- After a tool change merges, run `node tools/sync.mjs <app repo>` for each
  app repo and open one PR per repo. App repos never edit `vendor/factory/`.
- After you file or close an "Adopt the factory <name> standard" issue, or
  add a standard, run `node tools/adoption.mjs --write` and commit
  `docs/adoption.md`.
- A new standard or target gets a row in README.md in the same PR.
  `tools/targets-lint.mjs` fails when README.md does not link one.
- Run `node --test tests/*.test.mjs`, `node tools/targets-lint.mjs` and
  `npx -p typescript@5.9 tsc -p tsconfig.json` before you push.
- In `standards/factory.md`, `RUN.md` and `targets/`, name tiers (`small`,
  `standard`, `deep`) and capabilities, never one harness's tool or model.
  `tools/targets-lint.mjs` refuses those names.
