import { test } from 'node:test';
import assert from 'node:assert/strict';
import { render, standards } from '../tools/adoption.mjs';

test('render: open, done, none, second repo, security', () => {
  const targets = [{ name: 'A', repos: ['o/a', 'o/site'], security: 'security' }, { name: 'B', repos: ['o/b'], security: 'area:security' }];
  const adoption = [
    { repo: 'o/a', number: 1, title: 'Adopt the factory gates standard', state: 'OPEN', url: 'u1' },
    { repo: 'o/site', number: 2, title: 'Adopt the factory gates standard', state: 'OPEN', url: 'u2' },
    { repo: 'o/b', number: 3, title: 'Web: Adopt the factory gates standard', state: 'CLOSED', url: 'u3' },
  ];
  const out = render({ targets, names: ['gates', 'site'], adoption, security: [{ repo: 'o/b', number: 9, title: 'Hole', url: 'u9' }], date: '2026-12-03' });
  assert.match(out, /\| gates \| \[#1\]\(u1\), \[site#2\]\(u2\) \| done \(\[#3\]\(u3\)\) \|/);
  assert.match(out, /\| site \| — \| — \|/);
  assert.match(out, /\| \*\*open gaps\*\* \| 2 \| 0 \|/);
  assert.match(out, /\| A \| 0 \| /);
  assert.match(out, /\| B \| 1 \| \[o\/b\]\(https:\/\/github.com\/o\/b\/issues\?q=is%3Aissue\+is%3Aopen\+label%3Aarea%3Asecurity\) \|/);
});

test('standards lists the files in standards/', () => {
  assert.ok(standards().includes('privacy'));
});
