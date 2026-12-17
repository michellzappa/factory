// Uploads a signed Android App Bundle to a Google Play track (standards/release.md).
// .github/workflows/play-release.yml runs it.
//
// Usage: node tools/play.mjs upload <package> <aab> <track>
// Environment: PLAY_ACCESS_TOKEN, a short-lived OAuth token for the
// androidpublisher scope. It is never printed.
// Play accepts only a draft release while the app itself is still a draft
// (before its first review). The tool then saves a draft release and says so.
// Request shapes: Google Play Developer API v3 (edits, bundles, tracks).
// Node built-ins only.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = 'https://androidpublisher.googleapis.com';
const APPS = '/androidpublisher/v3/applications';
export const TRACKS = ['internal', 'alpha', 'beta', 'production'];

/** fetch with the token; returns the JSON body, throws with Play's message. */
export function client(token, fetchFn = fetch) {
  return async (method, path, { json, bytes } = {}) => {
    const res = await fetchFn(`${ROOT}${path}`, {
      method,
      headers: {
        authorization: `Bearer ${token}`,
        ...(json ? { 'content-type': 'application/json' } : {}),
        ...(bytes ? { 'content-type': 'application/octet-stream' } : {}),
      },
      body: bytes ?? (json ? JSON.stringify(json) : undefined),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${text.slice(0, 600)}`);
    return text ? JSON.parse(text) : {};
  };
}

async function release(call, pkg, bytes, track, status) {
  const app = `${APPS}/${encodeURIComponent(pkg)}`;
  const edit = await call('POST', `${app}/edits`, { json: {} });
  try {
    const bundle = await call('POST', `/upload${app}/edits/${edit.id}/bundles?uploadType=media`, { bytes });
    const code = String(bundle.versionCode);
    await call('PUT', `${app}/edits/${edit.id}/tracks/${track}`, {
      json: { track, releases: [{ name: code, versionCodes: [code], status }] },
    });
    await call('POST', `${app}/edits/${edit.id}:commit`);
    return code;
  } catch (err) {
    await call('DELETE', `${app}/edits/${edit.id}`).catch(() => {});
    throw err;
  }
}

/** { versionCode, status } of the release on the track. */
export async function upload(call, pkg, bytes, track) {
  if (!TRACKS.includes(track)) throw new Error(`track ${track}: use one of ${TRACKS.join(', ')}`);
  try {
    return { versionCode: await release(call, pkg, bytes, track, 'completed'), status: 'completed' };
  } catch (err) {
    if (!/draft app/i.test(err.message)) throw err;
    return { versionCode: await release(call, pkg, bytes, track, 'draft'), status: 'draft' };
  }
}

async function main([command, pkg, aab, track]) {
  if (command !== 'upload' || !pkg || !aab || !track) throw new Error('usage: play.mjs upload <package> <aab> <track>');
  const token = process.env.PLAY_ACCESS_TOKEN;
  if (!token) throw new Error('PLAY_ACCESS_TOKEN is not set');
  const done = await upload(client(token), pkg, readFileSync(aab), track);
  console.log(`${pkg}: versionCode ${done.versionCode} on the ${track} track (${done.status})`);
  if (done.status === 'draft') console.log('::warning::The app is still a draft in Play, so this release is a draft. Roll it out in the Play Console.');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
