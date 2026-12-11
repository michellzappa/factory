import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verdict, details } from '../tools/pr-checks.mjs';

test('verdict: success and no checks are green, failure and error red, the rest pending', () => {
  assert.equal(verdict('SUCCESS'), 'green');
  assert.equal(verdict(null), 'green');
  assert.equal(verdict('FAILURE'), 'red');
  assert.equal(verdict('ERROR'), 'red');
  assert.equal(verdict('PENDING'), 'pending');
  assert.equal(verdict('EXPECTED'), 'pending');
});

test('details: one line per Actions run and commit status', () => {
  const lines = details(
    [
      { name: 'Typecheck', status: 'completed', conclusion: 'success' },
      { name: 'Secrets scan', status: 'completed', conclusion: 'failure' },
      { name: 'Build', status: 'in_progress', conclusion: null },
    ],
    [{ context: 'Vercel', state: 'pending' }, { context: 'Lint', state: 'error' }],
  );
  assert.deepEqual(lines, [
    'ok Typecheck: success',
    'x Secrets scan: failure',
    '.. Build: in_progress',
    '.. Vercel: pending',
    'x Lint: error',
  ]);
});
