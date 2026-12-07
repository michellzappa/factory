import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { applyIssueRule, INCIDENT_TITLE, parseArgs, robotRules, runSiteCheck, twinPath } from '../tools/site-check.mjs';

function withServer(handler) {
  return new Promise((resolve, reject) => {
    const server = http.createServer(handler);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        origin: `http://127.0.0.1:${addr.port}`,
        close: () => new Promise((r) => server.close(r)),
      });
    });
    server.on('error', reject);
  });
}

test('twinPath formats suffix and index twin styles', () => {
  assert.equal(twinPath('/', 'suffix'), '/index.md');
  assert.equal(twinPath('/', 'index'), '/index.md');
  assert.equal(twinPath('/pricing', 'suffix'), '/pricing.md');
  assert.equal(twinPath('/pricing/', 'suffix'), '/pricing.md');
  assert.equal(twinPath('/pricing', 'index'), '/pricing/index.md');
  assert.equal(twinPath('/help/faq', 'index'), '/help/faq/index.md');
});

test('robotRules matches specific agents before wildcard and prefers longer/allow rules', () => {
  const txt = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    'User-agent: OAI-SearchBot',
    'Disallow: /private/',
    'Allow: /private/public',
  ].join('\n');
  const rules = robotRules(txt, 'oai-searchbot');
  assert.equal(rules.find((r) => r.match.test('/private/secret')).allow, false);
  assert.equal(rules.find((r) => r.match.test('/private/public')).allow, true);
  assert.equal(robotRules(txt, 'claude-user').find((r) => r.match.test('/api/v1')).allow, false);
});

test('runSiteCheck passes for a compliant suffix site with direct noindex page', async () => {
  const srv = await withServer((req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (path === '/robots.txt') {
      res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
      return res.end(`User-Agent: *\nAllow: /\nSitemap: http://${req.headers.host}/sitemap.xml\n# http://${req.headers.host}/llms.txt\n`);
    }
    if (path === '/sitemap.xml') {
      res.writeHead(200, { 'content-type': 'application/xml' });
      return res.end(`<urlset><url><loc>http://${req.headers.host}/</loc></url><url><loc>http://${req.headers.host}/pricing</loc></url></urlset>`);
    }
    if (path === '/llms.txt' || path === '/llms-full.txt') {
      res.writeHead(200, { 'content-type': 'text/plain' });
      return res.end('# App\n\nSummary.\n');
    }
    if (path === '/index.md' || path === '/pricing.md' || path === '/promo.md') {
      const headers = { 'content-type': 'text/markdown; charset=utf-8', vary: 'Accept' };
      if (path === '/promo.md') headers['x-robots-tag'] = 'noindex';
      res.writeHead(200, headers);
      return res.end(`# ${path}\n`);
    }
    if (path === '/' || path === '/pricing' || path === '/promo') {
      const twin = twinPath(path, 'suffix');
      if (/\btext\/markdown\b/i.test(req.headers.accept ?? '')) {
        const headers = { 'content-type': 'text/markdown; charset=utf-8', vary: 'Accept' };
        if (path === '/promo') headers['x-robots-tag'] = 'noindex';
        res.writeHead(200, headers);
        return res.end(`# ${twin}\n`);
      }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', vary: 'Accept' });
      return res.end(`<html><head><link rel="alternate" type="text/markdown" href="${twin}"></head><body><main>hello</main></body></html>`);
    }
    res.writeHead(404).end('not found');
  });

  try {
    const res = await runSiteCheck({
      origin: srv.origin,
      core: ['/', '/pricing'],
      direct: ['/promo'],
      tries: 1,
      delayMs: 0,
    });
    assert.equal(res.ok, true, res.problems.join('\n'));
    assert.equal(res.checkedPages, 3);
  } finally {
    await srv.close();
  }
});

test('runSiteCheck passes for index-style twins', async () => {
  const srv = await withServer((req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (path === '/robots.txt') {
      res.writeHead(200, { 'content-type': 'text/plain' });
      return res.end(`User-Agent: *\nAllow: /\nSitemap: http://${req.headers.host}/sitemap.xml\n# http://${req.headers.host}/llms.txt\n`);
    }
    if (path === '/sitemap.xml') {
      res.writeHead(200, { 'content-type': 'application/xml' });
      return res.end(`<urlset><url><loc>http://${req.headers.host}/</loc></url><url><loc>http://${req.headers.host}/docs</loc></url></urlset>`);
    }
    if (path === '/llms.txt' || path === '/llms-full.txt') {
      res.writeHead(200, { 'content-type': 'text/plain' });
      return res.end('# Docs\n');
    }
    if (path === '/index.md' || path === '/docs/index.md') {
      res.writeHead(200, { 'content-type': 'text/markdown', vary: 'Accept' });
      return res.end(`# ${path}\n`);
    }
    if (path === '/' || path === '/docs') {
      const twin = twinPath(path, 'index');
      if (/\btext\/markdown\b/i.test(req.headers.accept ?? '')) {
        res.writeHead(200, { 'content-type': 'text/markdown', vary: 'Accept' });
        return res.end(`# ${twin}\n`);
      }
      res.writeHead(200, { 'content-type': 'text/html', vary: 'Accept' });
      return res.end(`<html><head><link rel="alternate" type="text/markdown" href="${twin}"></head><body><main>ok</main></body></html>`);
    }
    res.writeHead(404).end('missing');
  });

  try {
    const res = await runSiteCheck({ origin: srv.origin, twinStyle: 'index', core: ['/', '/docs'], tries: 1, delayMs: 0 });
    assert.equal(res.ok, true, res.problems.join('\n'));
    assert.equal(res.checkedPages, 2);
  } finally {
    await srv.close();
  }
});

test('runSiteCheck catches multiple failures in one run', async () => {
  const srv = await withServer((req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (path === '/robots.txt') {
      res.writeHead(200, { 'content-type': 'text/plain' });
      return res.end(`User-Agent: OAI-SearchBot\nDisallow: /pricing\nSitemap: http://${req.headers.host}/sitemap.xml\n`);
    }
    if (path === '/sitemap.xml') {
      res.writeHead(200, { 'content-type': 'application/xml' });
      return res.end(`<urlset><url><loc>http://${req.headers.host}/</loc></url><url><loc>http://${req.headers.host}/pricing</loc></url><url><loc>http://${req.headers.host}/promo</loc></url></urlset>`);
    }
    if (path === '/pricing') {
      res.writeHead(200, { 'content-type': 'text/html', 'cf-mitigated': 'challenge' });
      return res.end('<html><body>challenge</body></html>');
    }
    if (path === '/') {
      res.writeHead(200, { 'content-type': 'text/html' });
      return res.end('<html><body><div>no main tag</div></body></html>');
    }
    if (path === '/promo') {
      if (/\btext\/markdown\b/i.test(req.headers.accept ?? '')) {
        res.writeHead(200, { 'content-type': 'text/markdown', vary: 'Accept' });
        return res.end('# negotiated differs');
      }
      res.writeHead(200, { 'content-type': 'text/html', vary: 'Accept' });
      return res.end('<html><head><link rel="alternate" type="text/markdown" href="/promo/index.md"></head><body><main>promo</main></body></html>');
    }
    if (path === '/promo/index.md') {
      res.writeHead(200, { 'content-type': 'text/markdown', vary: 'Accept' });
      return res.end('# direct body');
    }
    res.writeHead(404).end('missing');
  });

  try {
    const res = await runSiteCheck({
      origin: srv.origin,
      twinStyle: 'index',
      core: ['/', '/pricing', '/missing'],
      direct: ['/promo'],
      tries: 1,
      delayMs: 0,
    });
    assert.equal(res.ok, false);
    const joined = res.problems.join('\n');
    assert.match(joined, /Missing agent index URL/);
    assert.match(joined, /Missing core page \/missing/);
    assert.match(joined, /\/promo appeared in the sitemap/);
    assert.match(joined, /robots\.txt disallows \/pricing for oai-searchbot/);
    assert.match(joined, /challenged by Cloudflare/);
    assert.match(joined, /has no main content/);
    assert.match(joined, /served different Markdown/);
  } finally {
    await srv.close();
  }
});

test('runSiteCheck retries transient edge failures before passing', async () => {
  let homeHits = 0;
  const srv = await withServer((req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (path === '/robots.txt') {
      res.writeHead(200, { 'content-type': 'text/plain' });
      return res.end(`User-Agent: *\nAllow: /\nSitemap: http://${req.headers.host}/sitemap.xml\n`);
    }
    if (path === '/sitemap.xml') {
      res.writeHead(200, { 'content-type': 'application/xml' });
      return res.end(`<urlset><url><loc>http://${req.headers.host}/</loc></url></urlset>`);
    }
    if (path === '/') {
      homeHits++;
      if (homeHits === 1) {
        res.writeHead(502, { 'content-type': 'text/plain' });
        return res.end('edge switching');
      }
      res.writeHead(200, { 'content-type': 'text/html' });
      return res.end('<html><body><main>ok</main></body></html>');
    }
    res.writeHead(404).end('missing');
  });

  try {
    const res = await runSiteCheck({
      origin: srv.origin,
      twins: false,
      llms: false,
      tries: 3,
      delayMs: 0,
    });
    assert.equal(res.ok, true, res.problems.join('\n'));
    assert.equal(homeHits, 2);
  } finally {
    await srv.close();
  }
});

test('applyIssueRule implements open, suppress <24h, daily comment >=24h, and recover close', () => {
  const calls = [];
  const fakeGh = (issues) => (args) => {
    calls.push(args);
    if (args[0] === 'issue' && args[1] === 'list') return JSON.stringify(issues);
    if (args[0] === 'issue' && args[1] === 'create') return 'https://github.com/o/r/issues/9\n';
    return '';
  };

  // 1. Failure with no open issue -> opens and exits 1
  const opened = applyIssueRule({
    repo: 'o/r',
    origin: 'https://example.com',
    ok: false,
    problems: ['/ (text/html): 500'],
    gh: fakeGh([]),
  });
  assert.equal(opened.action, 'opened');
  assert.equal(opened.exitCode, 1);

  // 2. Failure within 24h -> suppresses duplicate comment and exits 0
  const now = Date.parse('2026-12-07T12:00:00Z');
  const suppressed = applyIssueRule({
    repo: 'o/r',
    origin: 'https://example.com',
    ok: false,
    problems: ['/ (text/html): 500'],
    now,
    gh: fakeGh([{ number: 9, title: INCIDENT_TITLE, createdAt: '2026-12-07T06:00:00Z', url: 'https://github.com/o/r/issues/9', comments: [] }]),
  });
  assert.equal(suppressed.action, 'suppressed');
  assert.equal(suppressed.exitCode, 0);

  // 3. Failure >= 24h since last comment -> posts 1 daily update and exits 0
  const commented = applyIssueRule({
    repo: 'o/r',
    origin: 'https://example.com',
    ok: false,
    problems: ['/ (text/html): 500'],
    now,
    gh: fakeGh([{
      number: 9,
      title: INCIDENT_TITLE,
      createdAt: '2026-12-05T00:00:00Z',
      url: 'https://github.com/o/r/issues/9',
      comments: [{ createdAt: '2026-12-06T11:00:00Z' }],
    }]),
  });
  assert.equal(commented.action, 'commented');
  assert.equal(commented.exitCode, 0);

  // 4. Success with open issue -> comments Recovered and closes
  const closed = applyIssueRule({
    repo: 'o/r',
    origin: 'https://example.com',
    ok: true,
    problems: [],
    gh: fakeGh([{ number: 9, title: INCIDENT_TITLE, createdAt: '2026-12-05T00:00:00Z', url: 'https://github.com/o/r/issues/9', comments: [] }]),
  });
  assert.equal(closed.action, 'closed');
  assert.equal(closed.exitCode, 0);
  assert.ok(calls.some((c) => c[0] === 'issue' && c[1] === 'close' && c.includes('9')));
});

test('parseArgs handles flags cleanly', () => {
  const parsed = parseArgs(['https://example.com', '--twin-style', 'index', '--core', '/,/help', '--direct', '/promo', '--no-twins']);
  assert.equal(parsed.origin, 'https://example.com');
  assert.equal(parsed.twinStyle, 'index');
  assert.deepEqual(parsed.core, ['/', '/help']);
  assert.deepEqual(parsed.direct, ['/promo']);
  assert.equal(parsed.twins, false);
});
