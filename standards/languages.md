# Languages and markets: the house standard

Status: standard, 2026-12-23. Source: WERK (`michellzappa/werk`:
`spec/lang/`, `spec/markets.json`, `docs/markets/`, `scripts/gen-lang.mjs`),
with Septena (`registry/l10n`) and Bipe (pt-BR first) for parity.

This standard covers which languages an app has, where the words live, how
they reach every client, and what a market needs besides words. Localized
pages follow [site.md](site.md) §10. Store locales follow
[store.md](store.md).

Write rules for agents in ASD-STE100 technical English.

---

## 1. A market, not a translation

- A new language starts with a short study: what people there type in
  search, what differs in their practice (sizes, rules, units), and what a
  native reader must look at. One file per language in `docs/markets/`.
- The study changes the product: the default values, the order of the
  options, the national rule that applies. The rest of the options stay
  available behind "More".
- The region of the device decides the market. The language decides the
  words. Keep the two apart: German serves Germany and Austria.
- A page answers a phrase that people type. A page with no such phrase
  exists for people who navigate to it and is `noindex`.
- A search suggestion proves that a phrase is typed. It says nothing about
  volume. Say so in the study.
- An app with one market on purpose (Bipe, Toda Palavra) has one language.
  This standard does not ask for more.

## 2. One source for the words

- UI strings live in one catalog. The other clients are generated from it
  (WERK: the Apple string catalog gives Android `strings.xml` and the web).
- Longer text (explainers, page copy, glossary) lives in one file per
  language, so that one reader can check a whole language.
- Code and internal ids are in English, whatever the first market is.
- A new string lands in every language in the same commit.

## 3. The check

The gate fails when:

- a language misses a key, or has a key that the source does not have;
- the placeholders of a string differ between languages;
- a generated file differs from its source.

Test plurals with the numbers 0, 1, 2 and 5. Do not build a sentence from
parts that need grammar.

## 4. Say what is not checked

- A language that no native reader has read is marked in its file
  (`review: needs_review`). Only a named reader removes the mark.
- For specialist words, let people correct them: a "Suggest a better word"
  action that opens the support door ([feedback.md](feedback.md) §2). Do not
  show a "not checked" label alone: it gives the person a doubt and nothing
  to do about it.
- A national rule or value carries its source and the date it was read. A
  market where no rule was found shows none.

## 5. Checklist for a new language

- [ ] The study in `docs/markets/`.
- [ ] The catalog, the language file and the store locale, in one PR.
- [ ] Defaults and rules for each country of the language.
- [ ] The longest strings looked at on a phone.
- [ ] The review mark, until a native reader has read it.
