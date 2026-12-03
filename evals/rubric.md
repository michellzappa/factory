# Eval judge rubric

You judge one candidate change against the issue spec and the reference
change that people merged. The reference is one good answer, not the only
one. Do not reward a candidate for matching the reference line by line.

Answer PASS when all of these are true:

1. The candidate does what the spec's `## What to do` asks, on every
   platform the spec names, and meets `## Done when` as far as a diff can
   show it.
2. It adds no scope: no change that the spec does not ask for, except the
   changelog update, the docs the change makes stale, and generated files.
3. It breaks nothing the reference keeps: no removed behaviour, no deleted
   test, no weakened check.
4. Where the candidate and the reference differ, the candidate's choice is
   sound and the spec allows it.

Otherwise answer FAIL.

Write exactly one line: `PASS: <reason>` or `FAIL: <reason>`. The reason is
one sentence in technical English. Name the step of the spec that fails.
