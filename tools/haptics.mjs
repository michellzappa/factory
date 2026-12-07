// The house haptics check (standards/haptics.md). Vendored into every app
// repo as vendor/factory/haptics.mjs. Node built-ins only.
//
// Screens play haptics through the app's vocabulary file (Haptics.swift,
// Haptics.kt, Haptics.java): named events such as tick, on, off, confirm.
// A raw platform haptic call outside that file is an error: it plays a feel
// with no name, and the platforms drift.
//
// Usage (run anywhere inside the repo):
//   haptics.mjs --check     exit 1 when a tracked .swift, .kt or .java file
//                           outside a vocabulary file calls a platform
//                           haptic API

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { basename, join } from 'node:path';

const SOURCE = /\.(swift|kt|java)$/;
const VOCABULARY = new Set(['Haptics.swift', 'Haptics.kt', 'Haptics.java']);

/** The platform haptic APIs that only the vocabulary file may call. */
export const RAW = [
  ['UIImpactFeedbackGenerator', /\bUIImpactFeedbackGenerator\b/],
  ['UINotificationFeedbackGenerator', /\bUINotificationFeedbackGenerator\b/],
  ['UISelectionFeedbackGenerator', /\bUISelectionFeedbackGenerator\b/],
  ['UICanvasFeedbackGenerator', /\bUICanvasFeedbackGenerator\b/],
  ['sensoryFeedback', /\.sensoryFeedback\s*\(/],
  ['CHHapticEngine', /\bCHHapticEngine\b/],
  ['NSHapticFeedbackManager', /\bNSHapticFeedbackManager\b/],
  ['WKInterfaceDevice.play', /\bWKInterfaceDevice\b.*\.play\s*\(/],
  ['kSystemSoundID_Vibrate', /\bkSystemSoundID_Vibrate\b/],
  ['performHapticFeedback', /\bperformHapticFeedback\s*\(/],
  ['HapticFeedbackType', /\bHapticFeedbackType\./],
  ['HapticFeedbackConstants', /\bHapticFeedbackConstants\./],
  ['Vibrator', /\b(Vibrator|VibratorManager|VibrationEffect)\b/],
];

/** True for the file that holds the app's haptic events. */
export function isVocabulary(path) {
  return VOCABULARY.has(basename(path));
}

/** The raw haptic calls in one source text: [{ line, api }]. Comment lines are skipped. */
export function findRaw(text) {
  const found = [];
  text.split('\n').forEach((raw, i) => {
    const line = raw.trim();
    if (line.startsWith('//') || line.startsWith('*') || line.startsWith('/*') || line.startsWith('import ')) return;
    for (const [api, re] of RAW) if (re.test(line)) found.push({ line: i + 1, api });
  });
  return found;
}

/** Problems for a list of { path, text }: one line per raw call outside a vocabulary file. */
export function problems(files) {
  const out = [];
  for (const { path, text } of files) {
    if (isVocabulary(path)) continue;
    for (const { line, api } of findRaw(text)) {
      out.push(`${path}:${line}: ${api} outside the haptics vocabulary. Play a named event from Haptics.swift or Haptics.kt (standards/haptics.md).`);
    }
  }
  return out;
}

function main() {
  const args = process.argv.slice(2);
  if (!args.includes('--check')) {
    console.error('usage: haptics.mjs --check');
    process.exit(2);
  }
  const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
  const paths = execFileSync('git', ['-C', root, 'ls-files'], { encoding: 'utf8' })
    .split('\n')
    .filter((p) => SOURCE.test(p) && !p.startsWith('vendor/'));
  const files = paths.map((path) => ({ path, text: readFileSync(join(root, path), 'utf8') }));
  const found = problems(files);
  if (found.length) {
    for (const p of found) console.error(p);
    process.exit(1);
  }
  const vocab = paths.filter(isVocabulary);
  if (paths.length && !vocab.length) {
    console.log('haptics: no raw calls, and no vocabulary file yet (Haptics.swift or Haptics.kt). A mobile app needs one (standards/haptics.md §2).');
  } else {
    console.log(`haptics: ok${vocab.length ? ` (${vocab.join(', ')})` : ''}`);
  }
}

if (process.argv[1] && basename(process.argv[1]) === 'haptics.mjs') main();
