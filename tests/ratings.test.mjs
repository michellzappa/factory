import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { findViolations, isPromptFile, problems } from '../tools/ratings.mjs';

describe('ratings.mjs', () => {
  it('recognizes prompt files by name', () => {
    assert.equal(isPromptFile('SeptenaCore/RatingPrompt.swift'), true);
    assert.equal(isPromptFile('android/app/src/main/java/RatingPrompt.kt'), true);
    assert.equal(isPromptFile('Sources/AppReviewPrompt.swift'), true);
    assert.equal(isPromptFile('Septask/TaskRowView.swift'), false);
    assert.equal(isPromptFile('docs/RatingPrompt.md'), false);
  });

  it('flags raw review APIs outside a prompt file', () => {
    const out = problems([
      { path: 'Septask/TaskRowView.swift', text: '@Environment(\\.requestReview) private var requestReview\nAppStore.requestReview(in: scene)' },
      { path: 'android/TaskScreen.kt', text: 'val mgr = ReviewManagerFactory.create(ctx)\nmgr.launchReviewFlow(activity, info)' },
    ]);
    assert.equal(out.length, 4);
    assert.match(out[0], /outside a RatingPrompt file/);
    assert.match(out[2], /ReviewManagerFactory/);
  });

  it('allows modern native APIs inside a prompt file', () => {
    const out = problems([
      { path: 'SeptenaCore/RatingPrompt.swift', text: '@Environment(\\.requestReview) private var requestReview\nAppStore.requestReview(in: scene)' },
      { path: 'android/RatingPrompt.kt', text: 'val mgr = ReviewManagerFactory.create(ctx)\nmgr.requestReviewFlow()\nmgr.launchReviewFlow(activity, info)' },
    ]);
    assert.deepEqual(out, []);
  });

  it('refuses deprecated SKStoreReviewController everywhere', () => {
    const out = problems([
      { path: 'SeptenaCore/RatingPrompt.swift', text: 'SKStoreReviewController.requestReview()' },
      { path: 'Septask/SettingsView.swift', text: 'SKStoreReviewController.requestReview(in: scene)' },
    ]);
    assert.equal(out.length, 2);
    assert.match(out[0], /deprecated SKStoreReviewController/);
  });

  it('skips comments, imports, and ratings-lint:allow', () => {
    const code = [
      'import com.google.android.play.core.review.ReviewManagerFactory',
      '// Never call SKStoreReviewController.requestReview()',
      '// ratings-lint:allow test fixture',
      'AppStore.requestReview(in: scene)',
    ].join('\n');
    assert.deepEqual(findViolations(code, { promptFile: false }), []);
  });
});
