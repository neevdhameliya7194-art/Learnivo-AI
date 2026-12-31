import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Associative memory lab: key, matches, largest word, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('key register');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 816');
  await page.getByTestId('lab-associative').click();
  await expect(page).toHaveURL(/\/lab\/assocmem$/);

  await expect(page.getByTestId('asm-answer')).toHaveText('2 words match: 2 and 3. They are read out one after another.');
  await expect(page.getByTestId('asm-cost')).toContainText('4 words × 9 bits = 36 one-bit comparators');
  await expect(page.getByTestId('lab-note')).toHaveText('Bit 1: 3 words of 4 have a 1. Drop the other 1.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Bit 2: no word left has a 1. Keep all 3.');
  await expect(page.getByTestId('asm-extreme')).toHaveText('The largest is 101111000 = 376, found in 9 questions, however many words are stored.');
  await auditBoth(page, '/lab/assocmem three bits', findings);

  await page.getByTestId('asm-example-2').click();
  await expect(page.getByTestId('asm-answer')).toHaveText('2 words match: 2 and 4. They are read out one after another.');
  await page.getByTestId('asm-smallest').click();
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('asm-extreme')).toHaveText('The smallest is 0001 = 1, found in 4 questions, however many words are stored.');
  await auditBoth(page, '/lab/assocmem whole word', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('asm-key').fill('111');
  await expect(page.getByTestId('asm-error')).toHaveText('The key needs 4 bits, like the words. Showing the last answer that worked.');
  await expect(page.getByTestId('asm-answer')).toContainText('2 and 4');
  await page.getByTestId('asm-key').fill('0000');
  await expect(page.getByTestId('asm-error')).toHaveCount(0);
  await expect(page.getByTestId('asm-answer')).toHaveText('The key selects no bit, so every word matches.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=assocmem&seed=7');
  const set = practiceSet(7, 5, ['assocmem']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Associative memory');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
