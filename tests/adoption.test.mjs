import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lightRepos, parseRef, render, renderLight, standards } from '../tools/adoption.mjs';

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

test('parseRef: own repo and another repo', () => {
  assert.deepEqual(parseRef('#3', 'o/a'), { repo: 'o/a', number: 3 });
  assert.deepEqual(parseRef('o/kit#15', 'o/a'), { repo: 'o/kit', number: 15 });
  assert.equal(parseRef('3', 'o/a'), null);
});

test('renderLight: titled issue, named umbrella, shared repo, n/a, met', () => {
  const light = {
    standards: ['agents', 'changelog', 'privacy'],
    repos: [
      { name: 'A', repo: 'o/a', apply: ['agents', 'changelog', 'privacy'], issues: { agents: 'o/kit#15', changelog: '#4' } },
      { name: 'B', repo: 'o/b', apply: ['agents', 'changelog'], issues: {} },
    ],
  };
  const adoption = [
    { repo: 'o/a', number: 7, title: 'Adopt the factory privacy standard', state: 'CLOSED', url: 'u7' },
    { repo: 'o/b', number: 2, title: 'Adopt the factory changelog standard', state: 'OPEN', url: 'u2' },
  ];
  const refs = [{ repo: 'o/kit', number: 15, state: 'OPEN', url: 'u15' }, { repo: 'o/a', number: 4, state: 'OPEN', url: 'u4' }];
  const out = renderLight({ light, adoption, refs, date: '2026-12-11' });
  assert.match(out, /\| \[A\]\(https:\/\/github.com\/o\/a\) \| \[kit#15\]\(u15\) \| \[#4\]\(u4\) \| done \(\[#7\]\(u7\)\) \| 2 \|/);
  assert.match(out, /\| \[B\]\(https:\/\/github.com\/o\/b\) \| — \| \[#2\]\(u2\) \| n\/a \| 1 \|/);
});

test('ops/light.json parses', () => {
  assert.ok(lightRepos().repos.length > 0);
});
