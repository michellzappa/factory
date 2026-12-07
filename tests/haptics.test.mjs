import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findRaw, isVocabulary, problems } from '../tools/haptics.mjs';

test('findRaw: UIKit, SwiftUI and Android calls', () => {
  const swift = [
    'UIImpactFeedbackGenerator(style: .light).impactOccurred()',
    '.sensoryFeedback(.success, trigger: done)',
    '// UISelectionFeedbackGenerator in a comment',
  ].join('\n');
  assert.deepEqual(findRaw(swift).map((f) => f.api), ['UIImpactFeedbackGenerator', 'sensoryFeedback']);

  const kotlin = [
    'import androidx.compose.ui.hapticfeedback.HapticFeedbackType',
    'haptics.performHapticFeedback(HapticFeedbackType.LongPress)',
    'val v = context.getSystemService(Vibrator::class.java)',
  ].join('\n');
  assert.deepEqual(findRaw(kotlin).map((f) => f.api), ['performHapticFeedback', 'HapticFeedbackType', 'Vibrator']);
  assert.equal(findRaw(kotlin)[0].line, 2);
});

test('findRaw: named events pass', () => {
  assert.deepEqual(findRaw('haptics.play(Haptic.On)\n.haptics(feel)\nfeel.play(.confirm)'), []);
});

test('problems: the vocabulary file may call the platform', () => {
  const files = [
    { path: 'ios/App/Haptics.swift', text: '.sensoryFeedback(trigger: pulse) { _, p in p.kind.feedback }' },
    { path: 'android/app/src/main/java/a/Haptics.kt', text: 'performHapticFeedback(h.type)' },
    { path: 'ios/App/FeedView.swift', text: 'x\nUINotificationFeedbackGenerator().notificationOccurred(.success)' },
  ];
  assert.ok(isVocabulary(files[0].path));
  const out = problems(files);
  assert.equal(out.length, 1);
  assert.match(out[0], /^ios\/App\/FeedView\.swift:2: UINotificationFeedbackGenerator outside/);
});
