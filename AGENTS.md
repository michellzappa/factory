# AGENTS.md

This repo holds the house standards for the software factory and the tools
that enforce them. Read [README.md](README.md) first.

- Standards are rules for agents. Write them in ASD-STE100 Simplified
  Technical English: active voice, one idea per sentence, the same word for
  the same thing.
- State a rule once, here. A target playbook (`targets/`) holds only what is
  different for that app. Never copy a rule from `standards/` into a target.
- Tools use Node built-ins only. No dependencies.
- After a tool change merges, run `node tools/sync.mjs <app repo>` for each
  app repo and open one PR per repo. App repos never edit `vendor/factory/`.
- Run `node --test tests/*.test.mjs` before you push.
