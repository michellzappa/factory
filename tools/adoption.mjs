// Writes the adoption tables in docs/adoption.md from GitHub issues.
// The target tables sit between <!-- adoption:start --> and <!-- adoption:end -->,
// the light repo table (ops/light.json, standards/factory.md §15) between
// <!-- light:start --> and <!-- light:end -->; the rest of the file is
// written by hand.
//
// Usage: node tools/adoption.mjs          print the tables
//        node tools/adoption.mjs --write  update docs/adoption.md
// Needs `gh` signed in with read access to every target repo (Starlings is
// private, so a GitHub Actions token cannot run it). The factory run and any
// agent that files or closes an adoption issue run it.
// Node built-ins only.

import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readTarget } from './factory-state.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** The targets, from the `json factory-target` block of each targets/*.md. */
// Column order in docs/adoption.md. A new target goes after these.
const ORDER = ['starlings', 'septena', 'bipe', 'headroom', 'envisioning', 'cargo', 'todapalavra'];
const col = (f) => (ORDER.includes(f) ? ORDER.indexOf(f) : ORDER.length);

export function targets(dir = join(ROOT, 'targets')) {
  const files = readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3));
  return files.sort((a, b) => col(a) - col(b) || a.localeCompare(b)).map((f) => {
    const md = readFileSync(join(dir, `${f}.md`), 'utf8');
    const t = readTarget(md, f);
    const name = /^# Target: (.+)$/m.exec(md)?.[1] ?? t.name;
    return { name, repos: t.issueRepos, security: t.labels.security };
  });
}

const TITLE = /adopt the factory ([a-z-]+) standard/i;

/** The standards, from standards/*.md, in file order. */
export function standards(dir = join(ROOT, 'standards')) {
  return readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3)).sort();
}

/** issues: [{ repo, number, title, state, url }] → the markdown tables. */
export function render({ targets, names, adoption, security, date }) {
  const short = (target, issue) => (issue.repo === target.repos[0] ? `#${issue.number}` : `${issue.repo.split('/')[1]}#${issue.number}`);
  const cell = (target, name) => {
    const found = adoption.filter((i) => target.repos.includes(i.repo) && TITLE.exec(i.title)?.[1].toLowerCase() === name);
    if (!found.length) return '—';
    const open = found.filter((i) => i.state === 'OPEN');
    if (!open.length) return `done (${found.map((i) => `[${short(target, i)}](${i.url})`).join(', ')})`;
    return open.map((i) => `[${short(target, i)}](${i.url})`).join(', ');
  };
  const head = `| Standard | ${targets.map((t) => t.name).join(' | ')} |\n|---|${targets.map(() => '---|').join('')}`;
  const rows = names.map((n) => `| ${n} | ${targets.map((t) => cell(t, n)).join(' | ')} |`);
  const counts = targets.map((t) => adoption.filter((i) => t.repos.includes(i.repo) && i.state === 'OPEN').length);
  const sec = targets.map((t) => {
    const n = security.filter((i) => t.repos.includes(i.repo)).length;
    const links = t.repos.map((r) => `[${r}](https://github.com/${r}/issues?q=is%3Aissue+is%3Aopen+label%3A${encodeURIComponent(t.security)})`).join(', ');
    return `| ${t.name} | ${n} | ${links} |`;
  });
  return [
    `Generated ${date} by \`node tools/adoption.mjs --write\`. A link is an open adoption issue: the gap. "done" means the adoption issue is closed. "—" means no adoption issue: the app follows the standard, or the standard does not apply.`,
    '',
    head,
    ...rows,
    `| **open gaps** | ${counts.join(' | ')} |`,
    '',
    'Open security issues (each target\'s security label):',
    '',
    '| App | Open | List |',
    '|---|---|---|',
    ...sec,
  ].join('\n');
}

/** The light repos, from ops/light.json. */
export function lightRepos(file = join(ROOT, 'ops', 'light.json')) {
  return JSON.parse(readFileSync(file, 'utf8'));
}

/** A ref in light.json issues: "#12" (the repo itself) or "owner/repo#12". */
export function parseRef(ref, repo) {
  const m = /^(?:([\w.-]+\/[\w.-]+))?#(\d+)$/.exec(ref);
  return m ? { repo: m[1] ?? repo, number: Number(m[2]) } : null;
}

/**
 * The light repo table. adoption: issues titled "Adopt the factory <name>
 * standard" in the light repos; refs: [{ repo, number, state, url }] for the
 * issues that light.json names.
 */
export function renderLight({ light, adoption, refs, date }) {
  const names = light.standards;
  const link = (repo, i) => `[${i.repo === repo ? '' : i.repo.split('/')[1]}#${i.number}](${i.url})`;
  const found = (r, n) => {
    const titled = adoption.filter((i) => i.repo === r.repo && TITLE.exec(i.title)?.[1].toLowerCase() === n);
    const ref = r.issues?.[n] && parseRef(r.issues[n], r.repo);
    const named = ref ? refs.filter((i) => i.repo === ref.repo && i.number === ref.number) : [];
    return [...titled, ...named];
  };
  const cell = (r, n) => {
    if (!r.apply.includes(n)) return 'n/a';
    const all = found(r, n);
    if (!all.length) return '—';
    const open = all.filter((i) => i.state === 'OPEN');
    if (!open.length) return `done (${all.map((i) => link(r.repo, i)).join(', ')})`;
    return open.map((i) => link(r.repo, i)).join(', ');
  };
  const gaps = (r) => r.apply.filter((n) => found(r, n).some((i) => i.state === 'OPEN')).length;
  return [
    `Generated ${date} by \`node tools/adoption.mjs --write\` from \`ops/light.json\`. A link is an open adoption issue. "—" means the repo meets the standard. "n/a" means the standard does not apply (standards/factory.md §15).`,
    '',
    `| Repo | ${names.join(' | ')} | open gaps |`,
    `|---|${names.map(() => '---|').join('')}---|`,
    ...light.repos.map((r) => `| [${r.name}](https://github.com/${r.repo}) | ${names.map((n) => cell(r, n)).join(' | ')} | ${gaps(r)} |`),
  ].join('\n');
}

function gh(args) {
  return JSON.parse(execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 }));
}

function fetchAll(targets) {
  const adoption = [];
  const security = [];
  for (const t of targets) {
    for (const repo of t.repos) {
      const rows = gh(['issue', 'list', '-R', repo, '--state', 'all', '--limit', '200', '--search', 'Adopt the factory in:title', '--json', 'number,title,state,url']);
      adoption.push(...rows.filter((r) => TITLE.test(r.title)).map((r) => ({ ...r, repo })));
      const sec = gh(['issue', 'list', '-R', repo, '--state', 'open', '--limit', '1000', '--label', t.security, '--json', 'number,title,state,url']);
      security.push(...sec.map((r) => ({ ...r, repo })));
    }
  }
  return { adoption, security };
}

function fetchLight(light) {
  const adoption = [];
  const refs = [];
  for (const r of light.repos) {
    const rows = gh(['issue', 'list', '-R', r.repo, '--state', 'all', '--limit', '200', '--search', 'Adopt the factory in:title', '--json', 'number,title,state,url']);
    adoption.push(...rows.filter((x) => TITLE.test(x.title)).map((x) => ({ ...x, repo: r.repo })));
  }
  const seen = new Set();
  for (const r of light.repos) {
    for (const ref of Object.values(r.issues ?? {}).map((x) => parseRef(x, r.repo))) {
      const key = `${ref.repo}#${ref.number}`;
      if (seen.has(key)) continue;
      seen.add(key);
      refs.push({ ...gh(['issue', 'view', String(ref.number), '-R', ref.repo, '--json', 'number,state,url']), repo: ref.repo });
    }
  }
  return { adoption, refs };
}

function replaceBlock(text, tag, out) {
  const re = new RegExp(`<!-- ${tag}:start -->[\\s\\S]*<!-- ${tag}:end -->`);
  if (!re.test(text)) throw new Error(`docs/adoption.md has no <!-- ${tag}:start --> / <!-- ${tag}:end --> markers`);
  return text.replace(re, () => `<!-- ${tag}:start -->\n${out}\n<!-- ${tag}:end -->`);
}

function main(argv) {
  const date = new Date().toISOString().slice(0, 10);
  const list = targets();
  const { adoption, security } = fetchAll(list);
  const out = render({ targets: list, names: standards(), adoption, security, date });
  const light = lightRepos();
  const fetched = fetchLight(light);
  const lightOut = renderLight({ light, ...fetched, date });
  if (!argv.includes('--write')) return console.log(`${out}\n\n${lightOut}`);
  const file = join(ROOT, 'docs', 'adoption.md');
  writeFileSync(file, replaceBlock(replaceBlock(readFileSync(file, 'utf8'), 'adoption', out), 'light', lightOut));
  console.log(`adoption: wrote ${adoption.length} adoption and ${security.length} security issues, and ${light.repos.length} light repos, into docs/adoption.md`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
