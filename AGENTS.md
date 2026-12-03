# AGENTS.md

This repo holds the house standards for the software factory and the tools
that enforce them. Read [README.md](README.md) first.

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
- Run `node --test tests/*.test.mjs` and `npx -p typescript@5.9 tsc -p
  tsconfig.json` before you push.
