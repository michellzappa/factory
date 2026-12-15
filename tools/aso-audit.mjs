#!/usr/bin/env node
// Live App Store incumbent and keyword audit (standards/distribution.md §4).
// Queries Apple's public iTunes Search API to check real top-N incumbents
// (rating count, average rating, last update year) instead of trusting
// third-party difficulty scores.
//
// Usage:
//   node tools/aso-audit.mjs --keywords "task manager,daily planner" [--country us] [--limit 5] [--json]
//   node tools/aso-audit.mjs --listing <path/to/store/listing.md> [--locale en-US] [--country us] [--json]
//
// Node built-ins only.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DEFAULT_COUNTRY = 'us';
const DEFAULT_LIMIT = 5;

/**
 * Extract comma-separated keywords from a store/listing.md file (standards/store.md §2).
 * Reads `#### keywords` under the matching `### <locale>` block (or the first locale if omitted).
 */
export function parseListingKeywords(markdown, locale = null) {
  const lines = markdown.split(/\r?\n/);
  let currentLocale = null;
  let inKeywords = false;
  const collected = [];

  for (const raw of lines) {
    const line = raw.trim();
    const locMatch = line.match(/^###\s+([a-z]{2}(?:-[A-Za-z0-9]+)?)\s*$/);
    if (locMatch) {
      currentLocale = locMatch[1];
      inKeywords = false;
      continue;
    }
    if (/^#{2,4}\s+/.test(line)) {
      const isKw = /^####\s+keywords\s*$/i.test(line);
      inKeywords = isKw && (locale ? currentLocale === locale : currentLocale !== null);
      continue;
    }
    if (inKeywords && line && !line.startsWith('<!--')) {
      for (const part of line.split(',')) {
        const kw = part.trim();
        if (kw) collected.push(kw);
      }
      if (!locale) break; // first matching locale only when locale not specified
    }
  }
  return [...new Set(collected)];
}

/**
 * Score live iTunes Search API results for one keyword.
 * Classifies opportunity as `open`, `winnable`, or `crowded` (standards/distribution.md §4).
 */
export function scoreIncumbents(keyword, apps, nowYear = new Date().getUTCFullYear()) {
  const normalized = (apps ?? []).map((a) => ({
    id: String(a.trackId ?? ''),
    name: String(a.trackName ?? '').trim(),
    developer: String(a.artistName ?? '').trim(),
    rating: Number(a.averageUserRating ?? 0),
    ratings: Number(a.userRatingCount ?? 0),
    price: String(a.formattedPrice ?? 'Free'),
    updated: String(a.currentVersionReleaseDate ?? '').slice(0, 10),
    updatedYear: Number(String(a.currentVersionReleaseDate ?? '').slice(0, 4)) || null,
  }));

  const top3 = normalized.slice(0, 3);
  const top1 = top3[0] ?? null;
  const top3MaxRatings = top3.length ? Math.max(...top3.map((a) => a.ratings)) : 0;
  const rated = top3.filter((a) => a.ratings > 5 && a.rating > 0);
  const avgRating = rated.length
    ? Number((rated.reduce((s, a) => s + a.rating, 0) / rated.length).toFixed(2))
    : 0;
  const staleCount = top3.filter((a) => a.updatedYear !== null && a.updatedYear <= nowYear - 2).length;
  const top1StaleWeak = Boolean(
    top1 && top1.updatedYear !== null && top1.updatedYear <= nowYear - 2 && top1.rating < 4.2,
  );

  let verdict = 'crowded';
  if (top3MaxRatings < 100) {
    verdict = 'open';
  } else if (top3MaxRatings < 500 || top1StaleWeak || (avgRating > 0 && avgRating < 4.0)) {
    verdict = 'winnable';
  }

  return {
    keyword,
    verdict,
    top3MaxRatings,
    avgRating,
    staleCount,
    top1,
    apps: normalized,
  };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Fetch top App Store apps for a keyword via Apple's public iTunes Search API.
 * Retries HTTP 429 with exponential backoff.
 */
export async function fetchItunesSearch(
  keyword,
  { country = DEFAULT_COUNTRY, limit = DEFAULT_LIMIT, fetchImpl = fetch, maxRetries = 3, baseDelayMs = 1200, sleepImpl = sleep } = {},
) {
  const url = new URL('https://itunes.apple.com/search');
  url.searchParams.set('term', keyword);
  url.searchParams.set('country', country.toLowerCase());
  url.searchParams.set('entity', 'software');
  url.searchParams.set('limit', String(limit));

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const res = await fetchImpl(url.toString(), {
      headers: { 'User-Agent': 'michellzappa-factory-aso-audit/1.0' },
    });
    if (res.status === 429 && attempt < maxRetries) {
      await sleepImpl(baseDelayMs * (attempt + 1));
      continue;
    }
    if (!res.ok) {
      throw new Error(`iTunes Search HTTP ${res.status} for "${keyword}" (${country})`);
    }
    const data = await res.json();
    return Array.isArray(data.results) ? data.results : [];
  }
  throw new Error(`iTunes Search HTTP 429 for "${keyword}" (${country}) after ${maxRetries} retries`);
}

/**
 * Audit a list of keywords and return scored results sorted by opportunity.
 */
export async function auditKeywords(keywords, opts = {}) {
  const country = (opts.country ?? DEFAULT_COUNTRY).toLowerCase();
  const limit = opts.limit ?? DEFAULT_LIMIT;
  const nowYear = opts.nowYear ?? new Date().getUTCFullYear();
  const paceMs = opts.paceMs ?? (opts.fetchImpl ? 0 : 400);
  const sleepImpl = opts.sleepImpl ?? sleep;
  const results = [];

  for (let i = 0; i < keywords.length; i++) {
    const kw = keywords[i];
    if (i > 0 && paceMs > 0) await sleepImpl(paceMs);
    const apps = await fetchItunesSearch(kw, {
      country,
      limit,
      fetchImpl: opts.fetchImpl ?? fetch,
      maxRetries: opts.maxRetries ?? 3,
      baseDelayMs: opts.baseDelayMs ?? 1200,
      sleepImpl,
    });
    results.push(scoreIncumbents(kw, apps, nowYear));
  }

  const order = { open: 0, winnable: 1, crowded: 2 };
  results.sort((a, b) => order[a.verdict] - order[b.verdict] || a.top3MaxRatings - b.top3MaxRatings);
  return { country, limit, auditedAt: new Date().toISOString().slice(0, 10), results };
}

/**
 * Render an audit report as a Markdown table.
 */
export function formatMarkdown(report) {
  const lines = [
    `# ASO Incumbent Audit (${report.country.toUpperCase()}, ${report.auditedAt})`,
    '',
    '| Keyword | Verdict | Max Top-3 Ratings | Top-3 Avg★ | Stale (2y+) | #1 Incumbent |',
    '|---|---:|---:|---:|---:|---|',
  ];
  for (const r of report.results) {
    const t1 = r.top1
      ? `${r.top1.name.replace(/\|/g, '/')} (${r.top1.rating.toFixed(1)}★, ${r.top1.ratings}, ${r.top1.updatedYear ?? '?'})`
      : '—';
    lines.push(
      `| ${r.keyword.replace(/\|/g, '/')} | **${r.verdict}** | ${r.top3MaxRatings} | ${r.avgRating ? r.avgRating.toFixed(1) : '—'} | ${r.staleCount} | ${t1} |`,
    );
  }
  return `${lines.join('\n')}\n`;
}

function parseArgs(argv) {
  const opts = { keywords: [], listing: null, locale: null, country: DEFAULT_COUNTRY, limit: DEFAULT_LIMIT, json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--keywords' && argv[i + 1]) {
      opts.keywords.push(...argv[++i].split(',').map((s) => s.trim()).filter(Boolean));
    } else if (a === '--listing' && argv[i + 1]) {
      opts.listing = argv[++i];
    } else if (a === '--locale' && argv[i + 1]) {
      opts.locale = argv[++i];
    } else if (a === '--country' && argv[i + 1]) {
      opts.country = argv[++i];
    } else if (a === '--limit' && argv[i + 1]) {
      opts.limit = Number(argv[++i]) || DEFAULT_LIMIT;
    } else if (a === '--json') {
      opts.json = true;
    }
  }
  return opts;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.listing) {
    const md = readFileSync(opts.listing, 'utf8');
    opts.keywords.push(...parseListingKeywords(md, opts.locale));
  }
  const unique = [...new Set(opts.keywords)];
  if (!unique.length) {
    console.error('usage: aso-audit.mjs --keywords "kw1,kw2" [--country us] [--limit 5] [--json]');
    console.error('       aso-audit.mjs --listing <store/listing.md> [--locale en-US] [--country us] [--json]');
    process.exit(2);
  }
  const report = await auditKeywords(unique, { country: opts.country, limit: opts.limit });
  process.stdout.write(opts.json ? `${JSON.stringify(report, null, 2)}\n` : formatMarkdown(report));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((err) => {
    console.error(`aso-audit: ${err.message}`);
    process.exit(1);
  });
}
