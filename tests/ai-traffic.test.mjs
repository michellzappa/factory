import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AI_REFERRAL_IDS, isTrackedAiPath, matchAiCrawler, matchAiReferral, normalizeAiPath } from '../lib/ai-traffic.ts';

test('matchAiCrawler matches recognized crawlers with specificity precedence', () => {
  assert.equal(matchAiCrawler('Mozilla/5.0 (compatible; GPTBot/1.0; +https://openai.com/gptbot)'), 'GPTBot');
  assert.equal(matchAiCrawler('Mozilla/5.0 (compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot)'), 'OAI-SearchBot');
  assert.equal(matchAiCrawler('OAI-SearchBot/1.0 GPTBot/1.0'), 'OAI-SearchBot');
  assert.equal(matchAiCrawler('Mozilla/5.0 (compatible; ChatGPT-User/1.0)'), 'ChatGPT-User');
  assert.equal(matchAiCrawler('ClaudeBot/1.0'), 'ClaudeBot');
  assert.equal(matchAiCrawler('Claude-SearchBot/1.0'), 'Claude-SearchBot');
  assert.equal(matchAiCrawler('Claude-User/1.0'), 'Claude-User');
  assert.equal(matchAiCrawler('anthropic-ai'), 'anthropic-ai');
  assert.equal(matchAiCrawler('PerplexityBot/1.0'), 'PerplexityBot');
  assert.equal(matchAiCrawler('Perplexity-User/1.0'), 'Perplexity-User');
  assert.equal(matchAiCrawler('Google-Extended'), 'Google-Extended');
  assert.equal(matchAiCrawler('Applebot-Extended/0.1'), 'Applebot-Extended');
  assert.equal(matchAiCrawler('meta-externalagent/1.1'), 'Meta-ExternalAgent');
  assert.equal(matchAiCrawler('cohere-ai'), 'cohere-ai');
  assert.equal(matchAiCrawler('Bytespider'), 'Bytespider');
  assert.equal(matchAiCrawler('CCBot/2.0'), 'CCBot');
  assert.equal(matchAiCrawler('Mozilla/5.0 Chrome/131.0.0.0 Safari/537.36'), null);
  assert.equal(matchAiCrawler(''), null);
  assert.equal(matchAiCrawler(null), null);
});

test('matchAiReferral matches Referer hostnames, subdomains, and utm_source precedence', () => {
  assert.equal(matchAiReferral('https://chatgpt.com/', ''), 'chatgpt');
  assert.equal(matchAiReferral('https://chat.openai.com/c/123', ''), 'chatgpt');
  assert.equal(matchAiReferral('https://claude.ai/chat/abc', ''), 'claude');
  assert.equal(matchAiReferral('https://www.perplexity.ai/search/foo', ''), 'perplexity');
  assert.equal(matchAiReferral('https://gemini.google.com/app', ''), 'gemini');
  assert.equal(matchAiReferral('https://copilot.microsoft.com/', ''), 'copilot');
  assert.equal(matchAiReferral('https://grok.com/', ''), 'grok');
  assert.equal(matchAiReferral('https://x.ai/', ''), 'grok');
  assert.equal(matchAiReferral('https://chat.mistral.ai/chat', ''), 'mistral');
  assert.equal(matchAiReferral('https://www.phind.com/', ''), 'phind');
  assert.equal(matchAiReferral('https://you.com/search', ''), 'you');
  assert.equal(matchAiReferral('https://poe.com/', ''), 'poe');
  assert.equal(matchAiReferral('https://kagi.com/', ''), 'kagi');

  assert.equal(matchAiReferral('', 'chatgpt.com'), 'chatgpt');
  assert.equal(matchAiReferral('https://google.com/', 'perplexity'), 'perplexity');
  assert.equal(matchAiReferral('https://example.com/', 'CLAUDE.AI'), 'claude');

  assert.equal(matchAiReferral('https://www.google.com/search?q=septena', ''), null);
  assert.equal(matchAiReferral('https://notchatgpt.com/', ''), null);
  assert.equal(matchAiReferral('not-a-url', ''), null);
  assert.equal(matchAiReferral('', ''), null);

  for (const id of AI_REFERRAL_IDS) {
    assert.equal(matchAiReferral('', id), id);
  }
});

test('isTrackedAiPath and normalizeAiPath filter and normalize paths', () => {
  assert.equal(isTrackedAiPath('/'), true);
  assert.equal(isTrackedAiPath('/ai'), true);
  assert.equal(isTrackedAiPath('/ai.md'), true);
  assert.equal(isTrackedAiPath('/robots.txt'), true);
  assert.equal(isTrackedAiPath('/llms.txt'), true);
  assert.equal(isTrackedAiPath('/sitemap.xml'), true);

  assert.equal(isTrackedAiPath('/api/signup'), false);
  assert.equal(isTrackedAiPath('/_next/static/chunk.js'), false);
  assert.equal(isTrackedAiPath('/scenes/agents/phone/light/0.png'), false);
  assert.equal(isTrackedAiPath('/og/ai.jpg'), false);
  assert.equal(isTrackedAiPath('/favicon.ico'), false);
  assert.equal(isTrackedAiPath('/custom/asset', { excludePrefixes: ['/custom/'] }), false);

  assert.equal(normalizeAiPath('/'), '/');
  assert.equal(normalizeAiPath('/ai/'), '/ai');
  assert.equal(normalizeAiPath('/compare/things///'), '/compare/things');
});
