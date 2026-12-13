import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseListingKeywords,
  scoreIncumbents,
  formatMarkdown,
  auditKeywords,
} from '../tools/aso-audit.mjs';

test('parseListingKeywords extracts locale-specific keywords from store/listing.md', () => {
  const md = [
    '## Platform: iOS (app.septena.ios)',
    '### en-US',
    '#### name',
    'Septena',
    '#### keywords',
    'task manager, daily planner, focus',
    '### pt-BR',
    '#### keywords',
    'tarefas, planejador, foco',
  ].join('\n');

  assert.deepEqual(parseListingKeywords(md, 'en-US'), ['task manager', 'daily planner', 'focus']);
  assert.deepEqual(parseListingKeywords(md, 'pt-BR'), ['tarefas', 'planejador', 'foco']);
  assert.deepEqual(parseListingKeywords(md), ['task manager', 'daily planner', 'focus']);
});

test('scoreIncumbents classifies open, winnable, and crowded markets', () => {
  const open = scoreIncumbents(
    'stage timer',
    [
      { trackId: 1, trackName: 'Old Timer', artistName: 'Dev A', averageUserRating: 4.5, userRatingCount: 11, currentVersionReleaseDate: '2022-05-01T00:00:00Z' },
      { trackId: 2, trackName: 'Timer 2', artistName: 'Dev B', averageUserRating: 4.0, userRatingCount: 17, currentVersionReleaseDate: '2025-01-01T00:00:00Z' },
    ],
    2026,
  );
  assert.equal(open.verdict, 'open');
  assert.equal(open.top3MaxRatings, 17);
  assert.equal(open.staleCount, 1);

  const winnableByStale = scoreIncumbents(
    'roof pitch',
    [
      { trackId: 10, trackName: 'Roof Factor', artistName: 'Legacy', averageUserRating: 3.8, userRatingCount: 900, currentVersionReleaseDate: '2019-06-01T00:00:00Z' },
      { trackId: 11, trackName: 'Pitch 2', artistName: 'Indie', averageUserRating: 4.5, userRatingCount: 58, currentVersionReleaseDate: '2026-01-01T00:00:00Z' },
    ],
    2026,
  );
  assert.equal(winnableByStale.verdict, 'winnable');

  const crowded = scoreIncumbents(
    'estimate maker',
    [
      { trackId: 20, trackName: 'Invoice Pro', artistName: 'BigCo', averageUserRating: 4.8, userRatingCount: 37305, currentVersionReleaseDate: '2026-12-01T00:00:00Z' },
      { trackId: 21, trackName: 'Freebie', artistName: 'MidCo', averageUserRating: 4.7, userRatingCount: 3034, currentVersionReleaseDate: '2026-11-01T00:00:00Z' },
    ],
    2026,
  );
  assert.equal(crowded.verdict, 'crowded');
  assert.equal(crowded.top3MaxRatings, 37305);
});

test('auditKeywords sorts open before winnable before crowded and formats markdown', async () => {
  const fixtures = {
    crowded: [{ trackId: 1, trackName: 'Giant', artistName: 'Corp', averageUserRating: 4.8, userRatingCount: 5000, currentVersionReleaseDate: '2026-10-01T00:00:00Z' }],
    open: [{ trackId: 2, trackName: 'Tiny', artistName: 'Solo', averageUserRating: 4.4, userRatingCount: 12, currentVersionReleaseDate: '2024-01-01T00:00:00Z' }],
  };
  const fakeFetch = async (url) => {
    const term = new URL(url).searchParams.get('term');
    return { ok: true, json: async () => ({ results: fixtures[term] ?? [] }) };
  };

  const report = await auditKeywords(['crowded', 'open'], { country: 'br', nowYear: 2026, fetchImpl: fakeFetch });
  assert.deepEqual(report.results.map((r) => r.keyword), ['open', 'crowded']);
  const md = formatMarkdown(report);
  assert.match(md, /# ASO Incumbent Audit \(BR,/);
  assert.match(md, /\| open \| \*\*open\*\* \| 12 \|/);
});

test('auditKeywords retries HTTP 429 with backoff', async () => {
  let calls = 0;
  const fakeFetch = async () => {
    calls += 1;
    if (calls < 3) return { ok: false, status: 429 };
    return {
      ok: true,
      status: 200,
      json: async () => ({
        results: [{ trackId: 9, trackName: 'Recovered', artistName: 'Solo', averageUserRating: 4.5, userRatingCount: 5, currentVersionReleaseDate: '2026-01-01T00:00:00Z' }],
      }),
    };
  };

  const report = await auditKeywords(['retry-me'], {
    country: 'us',
    nowYear: 2026,
    fetchImpl: fakeFetch,
    sleepImpl: async () => {},
  });
  assert.equal(calls, 3);
  assert.equal(report.results[0].verdict, 'open');
});
