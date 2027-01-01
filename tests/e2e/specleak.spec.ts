import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Leakage lab: tones on a bin and between bins, windows, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('weak tone');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 829');
  await page.getByTestId('lab-leakage').click();
  await expect(page).toHaveURL(/\/lab\/specleak$/);

  await expect(page.getByTestId('lkg-answer')).toHaveText('In bin 18 the weak tone gives −40 dB and the strong one leaks −25.5 dB: the weak tone is 14.5 dB below the leak, so it is hidden.');
  await expect(page.getByTestId('lkg-bins')).toHaveText('Two bins are 100 Hz apart. The strong tone lies at bin 10.5 and the weak one at bin 18. The strong tone reads −3.8 dB instead of 0.');
  await auditBoth(page, '/lab/specleak between bins', findings);

  await page.getByTestId('lkg-example-1').click();
  await expect(page.getByTestId('lkg-answer')).toContainText('the strong one leaks −62.2 dB: the weak tone is 22.2 dB above the leak, so it can be seen.');
  await page.getByTestId('lkg-hamming').click();
  await expect(page.getByTestId('lkg-answer')).toContainText('which is too close to be sure of it.');
  await page.getByTestId('lkg-example-2').click();
  await expect(page.getByTestId('lkg-answer')).toContainText('nothing hides the weak tone.');
  await page.getByTestId('lkg-n-128').click();
  await expect(page.getByTestId('lkg-bins')).toContainText('Two bins are 50 Hz apart. The strong tone lies at bin 20');
  await auditBoth(page, '/lab/specleak 128 samples', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('lkg-f2').fill('1010');
  await expect(page.getByTestId('lkg-error')).toHaveText('Both tones fall into the same bin, so they cannot be told apart. Use more samples or move one. Showing the last answer that worked.');
  await expect(page.getByTestId('lkg-bins')).toContainText('Two bins are 50 Hz apart.');
  await page.getByTestId('lkg-example-0').click();
  await expect(page.getByTestId('lkg-error')).toHaveCount(0);
  await expect(page.getByTestId('lkg-answer')).toContainText('so it is hidden.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=specleak&seed=7');
  const set = practiceSet(7, 5, ['specleak']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Spectral leakage');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
