import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Interleaving lab: both orders, lost codewords, delay, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('burst scratch');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 808');
  await page.getByTestId('lab-interleaving').click();
  await expect(page).toHaveURL(/\/lab\/burstilv$/);

  await expect(page.getByTestId('bil-answer')).toHaveText('Sent row by row, a burst of 4 puts up to 4 errors in one codeword: 1 of 4 codewords is lost. Interleaved, it is at most 1: every codeword is repaired.');
  await expect(page.getByTestId('bil-mixed')).toHaveText('Errors in each codeword: 1, 1, 1, 1. The code repairs 1, so any burst of up to 4 symbols is harmless.');
  await expect(page.getByTestId('bil-delay')).toContainText('about 2 × 28 = 56 symbol times');
  await auditBoth(page, '/lab/burstilv hamming', findings);

  await page.getByTestId('bil-example-1').click();
  await expect(page.getByTestId('bil-answer')).toContainText('Interleaved, it is at most 2: 2 of 4 codewords are lost.');
  await page.getByTestId('bil-example-2').click();
  await expect(page.getByTestId('bil-mixed')).toHaveText('Errors in each codeword: 2, 2, 2, 2, 2, 2. The code repairs 2, so any burst of up to 12 symbols is harmless.');
  await auditBoth(page, '/lab/burstilv stronger code', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('bil-repairs').fill('6');
  await expect(page.getByTestId('bil-error')).toHaveText('The code repairs 1 to 5 errors: fewer than half of its 12 symbols. Showing the last answer that worked.');
  await expect(page.getByTestId('bil-answer')).toContainText('a burst of 12');
  await page.getByTestId('bil-repairs').fill('1');
  await expect(page.getByTestId('bil-error')).toHaveCount(0);
  await expect(page.getByTestId('bil-answer')).toContainText('Interleaved, it is at most 2: 6 of 6 codewords are lost.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=burstilv&seed=7');
  const set = practiceSet(7, 5, ['burstilv']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Interleaving against bursts');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
