// One support backend for the small factory apps (standards/feedback.md §4 to
// §6). It stores each message, forwards it to the Starlings HQ workspace on
// the app channel, and keeps the replies for the sender's app to read.
//
// The sender has no account. The app makes a random token once and keeps it.
// The token opens the thread. Starlings only gets a hash of it.
//
// Web Crypto, fetch and D1 only.

import { APP_INTAKE_BODY_MAX_BYTES, APP_INTAKE_PATH, APP_INTAKE_PLATFORM_LABELS, APP_INTAKE_PLATFORMS, APP_INTAKE_SIGNATURE_HEADER, APP_INTAKE_TIMESTAMP_HEADER, appIntakeHeaders, appIntakeKey, appIntakeVerify, checkAppIntakeReply } from '../../../lib/app-intake.ts';
import type { AppIntakePlatform, AppIntakeSubmission, Checked } from '../../../lib/app-intake.ts';
import { APPS } from './apps.ts';

export const KINDS = ['question', 'problem', 'idea', 'correction'] as const;
export type Kind = (typeof KINDS)[number];

const TEXT_MAX = 4000;
const SUBJECT_MAX = 300;
const DAY = 86_400_000;
const PER_SENDER_A_DAY = 30;
/** For one app, all senders together. It stops a flood from many addresses. */
const PER_APP_A_DAY = 500;
const RETENTION = 365 * DAY;
const RETRY_AFTER = 10 * 60_000;

interface Statement { bind(...values: unknown[]): Statement; run(): Promise<unknown>; all<T>(): Promise<{ results: T[] }>; first<T>(): Promise<T | null> }
export interface Database { prepare(sql: string): Statement }
interface Limiter { limit(input: { key: string }): Promise<{ success: boolean }> }

export interface Env {
  DB: Database;
  /** 5 a minute. */
  LIMIT: Limiter;
  /** The origin of the Starlings workspace with the inbox. */
  INBOX_ORIGIN: string;
  /** The 64-hex key shared with that workspace. */
  APP_INTAKE_KEY?: string;
}
interface Context { waitUntil(work: Promise<unknown>): void }

export interface Message {
  app: string;
  token: string;
  id: string;
  kind: Kind;
  text: string;
  platform: AppIntakePlatform;
  subject?: string;
  version?: string;
  build?: number;
  language?: string;
}

interface Row {
  id: string; app: string; ref: string; kind: Kind; subject: string | null; text: string;
  platform: AppIntakePlatform; version: string | null; build: number | null; language: string | null;
}

export default {
  async fetch(request: Request, env: Env, ctx: Context): Promise<Response> {
    const { pathname } = new URL(request.url);
    const handler = { '/v1/support/messages': messages, '/v1/support/thread': thread, '/v1/support/replies': replies }[pathname];
    if (!handler) return answer(404, 'not_found');
    if (request.method !== 'POST') return answer(405, 'method');
    if (Number(request.headers.get('content-length') ?? 0) > 2 * APP_INTAKE_BODY_MAX_BYTES) return answer(413, 'too_large');
    const raw = await request.text();
    // A reply carries up to 20,000 characters; a message far less.
    if (raw.length > 2 * APP_INTAKE_BODY_MAX_BYTES) return answer(413, 'too_large');
    return handler(raw, request, env, ctx);
  },
};

// ---------------------------------------------------------------- from the app

async function messages(raw: string, request: Request, env: Env, ctx: Context): Promise<Response> {
  const checked = checkMessage(json(raw));
  if (!checked.ok) return answer(400, 'invalid', checked.errors);
  const m = checked.value;
  const ref = await senderRef(m.app, m.token);
  const ip = request.headers.get('cf-connecting-ip') ?? 'none';
  for (const key of [`from:${ref}`, `ip:${ip}`]) if (!(await env.LIMIT.limit({ key })).success) return answer(429, 'too_many');
  const now = Date.now();
  const count = await env.DB.prepare('SELECT COUNT(*) AS everyone, COALESCE(SUM(ref = ?), 0) AS mine FROM messages WHERE app = ? AND team = 0 AND at > ?')
    .bind(ref, m.app, now - DAY).first<{ everyone: number; mine: number }>();
  if (count && (count.mine >= PER_SENDER_A_DAY || count.everyone >= PER_APP_A_DAY)) return answer(429, 'too_many');
  // Stored before the answer. The same id twice is one message: the app may send again.
  await env.DB.prepare('INSERT OR IGNORE INTO messages (id, app, ref, team, kind, subject, text, platform, version, build, language, at) VALUES (?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(m.id, m.app, ref, m.kind, m.subject ?? null, m.text, m.platform, m.version ?? null, m.build ?? null, m.language ?? null, now).run();
  ctx.waitUntil(afterwards(env));
  return new Response(null, { status: 204 });
}

async function thread(raw: string, _request: Request, env: Env, ctx: Context): Promise<Response> {
  const body = json(raw) as Record<string, unknown> | undefined;
  const app = appId(body?.app);
  const token = tokenOf(body?.token);
  if (!app || !token) return answer(400, 'invalid');
  const { results } = await env.DB.prepare('SELECT id, team, subject, text, at FROM messages WHERE app = ? AND ref = ? ORDER BY at DESC, id LIMIT 200')
    .bind(app, await senderRef(app, token)).all<{ id: string; team: number; subject: string | null; text: string; at: number }>();
  ctx.waitUntil(forwardPending(env));
  return Response.json({
    messages: results.reverse().map((r) => ({ id: r.id, from: r.team ? 'team' : 'me', ...(r.subject ? { subject: r.subject } : {}), text: r.text, at: r.at })),
  }, { headers: { 'cache-control': 'no-store' } });
}

// ---------------------------------------------------------------- from Starlings

async function replies(raw: string, request: Request, env: Env): Promise<Response> {
  const key = appIntakeKey(env.APP_INTAKE_KEY);
  if (!key) return answer(503, 'not_configured');
  const signed = await appIntakeVerify(key, 'reply', {
    timestamp: request.headers.get(APP_INTAKE_TIMESTAMP_HEADER), signature: request.headers.get(APP_INTAKE_SIGNATURE_HEADER), rawBody: raw,
  });
  if (!signed) return answer(401, 'signature');
  const checked = checkAppIntakeReply(json(raw));
  if (!checked.ok) return answer(400, 'invalid', checked.errors);
  const { message_id, reporter_ref, text } = checked.value;
  const app = appId(reporter_ref.split(':')[0]);
  const known = app && await env.DB.prepare('SELECT platform FROM messages WHERE app = ? AND ref = ? LIMIT 1').bind(app, reporter_ref).first<{ platform: string }>();
  if (!known) return answer(404, 'unknown_sender');
  // The name of the person who answered stays in the inbox. The sender reads the app's name.
  await env.DB.prepare("INSERT OR IGNORE INTO messages (id, app, ref, team, kind, text, platform, at, forwarded_at) VALUES (?, ?, ?, 1, 'question', ?, ?, ?, ?)")
    .bind(`reply:${message_id}`, app, reporter_ref, text, known.platform, Date.now(), Date.now()).run();
  return new Response(null, { status: 204 });
}

// ---------------------------------------------------------------- to Starlings

async function afterwards(env: Env): Promise<void> {
  await forwardPending(env);
  await env.DB.prepare('DELETE FROM messages WHERE at < ?').bind(Date.now() - RETENTION).run();
}

/** Sends what Starlings does not have yet. A failed one waits, and a later request sends it. */
export async function forwardPending(env: Env, now = Date.now()): Promise<void> {
  const key = appIntakeKey(env.APP_INTAKE_KEY);
  if (!key) return;
  const { results } = await env.DB.prepare('SELECT * FROM messages WHERE forwarded_at IS NULL AND (tried_at IS NULL OR tried_at < ?) ORDER BY at LIMIT 10')
    .bind(now - RETRY_AFTER).all<Row>();
  for (const row of results) {
    await env.DB.prepare('UPDATE messages SET tried_at = ? WHERE id = ?').bind(now, row.id).run();
    const rawBody = JSON.stringify(submission(row));
    let status = 0;
    try {
      status = (await fetch(env.INBOX_ORIGIN + APP_INTAKE_PATH, { method: 'POST', headers: await appIntakeHeaders(key, 'intake', rawBody), body: rawBody })).status;
    } catch { /* Starlings did not answer. */ }
    if (status >= 200 && status < 300) await env.DB.prepare('UPDATE messages SET forwarded_at = ? WHERE id = ?').bind(Date.now(), row.id).run();
    // No text and no sender in the log.
    else console.error(JSON.stringify({ event: 'support_forward_failed', app: row.app, status }));
  }
}

export function submission(row: Row): AppIntakeSubmission {
  const name = APPS[row.app]?.name ?? row.app;
  return {
    message_id: row.id,
    kind: 'report',
    reporter: { ref: row.ref, name: `${name} · ${APP_INTAKE_PLATFORM_LABELS[row.platform]} · ${row.ref.split(':')[1]?.slice(0, 4)}` },
    text: row.subject ? `${row.subject}\n\n${row.text}` : row.text,
    report: {
      platform: row.platform,
      ...(row.version ? { app_version: row.version } : {}),
      ...(row.build === null ? {} : { build: row.build }),
      labels: [name, row.kind, ...(row.language ? [row.language] : [])],
      has_logs: false,
      screenshot_count: 0,
    },
  };
}

/** What Starlings knows a sender by: the app and a hash, never the token. */
export async function senderRef(app: string, token: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${app}:${token}`));
  return `${app}:${[...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 32)}`;
}

// ---------------------------------------------------------------- validation

const FIELDS = ['app', 'token', 'id', 'kind', 'text', 'platform', 'subject', 'version', 'build', 'language'];

/** Unknown keys are refused. */
export function checkMessage(input: unknown): Checked<Message> {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) return { ok: false, errors: ['body: object'] };
  const b = input as Record<string, unknown>;
  const errors = Object.keys(b).filter((k) => !FIELDS.includes(k)).map((k) => `${k}: unknown`);
  const need = <T>(name: string, value: T | undefined): T => { if (value === undefined) errors.push(name); return value as T; };
  const maybe = (name: string, max: number, pattern?: RegExp): string | undefined => {
    if (b[name] === undefined || b[name] === null || b[name] === '') return undefined;
    const v = line(b[name], max);
    if (!v || (pattern && !pattern.test(v))) { errors.push(name); return undefined; }
    return v;
  };
  const value = {
    app: need('app', appId(b.app)),
    token: need('token', tokenOf(b.token)),
    id: need('id', typeof b.id === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(b.id) ? b.id.toLowerCase() : undefined),
    kind: need('kind', KINDS.find((k) => k === b.kind)),
    text: need('text', line(b.text, TEXT_MAX)),
    platform: need('platform', APP_INTAKE_PLATFORMS.find((p) => p === b.platform)),
  };
  const subject = maybe('subject', SUBJECT_MAX);
  const version = maybe('version', 40);
  const language = maybe('language', 12, /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})?$/);
  const build = typeof b.build === 'number' && Number.isSafeInteger(b.build) && b.build >= 0 ? b.build : undefined;
  if (b.build !== undefined && b.build !== null && build === undefined) errors.push('build');
  if (errors.length) return { ok: false, errors };
  return { ok: true, value: { ...value, ...(subject ? { subject } : {}), ...(version ? { version } : {}), ...(language ? { language } : {}), ...(build === undefined ? {} : { build }) } };
}

function line(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const v = value.trim();
  return v.length > 0 && v.length <= max ? v : undefined;
}

function appId(value: unknown): string | undefined { return typeof value === 'string' && Object.hasOwn(APPS, value) ? value : undefined; }
function tokenOf(value: unknown): string | undefined { return typeof value === 'string' && /^[0-9a-f]{64}$/.test(value) ? value : undefined; }
function json(raw: string): unknown { try { return JSON.parse(raw); } catch { return undefined; } }
function answer(status: number, error: string, details?: string[]): Response { return Response.json({ error, ...(details ? { details } : {}) }, { status }); }
