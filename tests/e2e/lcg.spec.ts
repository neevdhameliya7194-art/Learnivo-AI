import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// This lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Random number lab: period, Hull–Dobell, stripes in pairs, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('congruential');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 628');
  await page.getByTestId('lab-pseudo-random').click();
  await expect(page).toHaveURL(/\/lab\/lcg$/);

  await expect(page.getByTestId('lc-answer')).toHaveText('The generator repeats after 16 numbers, which is all of m: the full period.');
  await expect(page.getByTestId('lab-note')).toHaveText('x1 = (5 × 7 + 3) mod 16 = 38 mod 16 = 6, so u = 6/16 = 0.375.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toContainText('This is the seed again: from here everything repeats.');
  await expect(page.getByTestId('lc-check')).toHaveCount(3);
  await both(page, '/lab/lcg full period', findings);

  await page.getByTestId('lc-example-1').click();
  await expect(page.getByTestId('lc-answer')).toHaveText('The generator repeats after only 8 numbers, although m = 32.');
  await expect(page.getByTestId('lc-check').first()).toHaveText('✗ c = 4 and m = 32 must have no common factor: gcd = 4.');
  await page.getByTestId('lc-example-2').click();
  await expect(page.getByTestId('lc-answer')).toContainText('1024 numbers, which is all of m');
  await both(page, '/lab/lcg stripes', findings);
  await page.getByTestId('lc-example-4').click();
  await expect(page.getByTestId('lc-answer')).toHaveText('The generator repeats after 30 numbers, m − 1: the best possible with c = 0.');

  // Mistakes keep the last answer.
  await page.getByTestId('lc-a').fill('40');
  await expect(page.getByTestId('lc-error')).toHaveText('The multiplier a must be a whole number from 1 to m − 1 = 30. Showing the last answer that worked.');
  await expect(page.getByTestId('lc-answer')).toContainText('30 numbers');
  await page.getByTestId('lc-a').fill('2');
  await expect(page.getByTestId('lc-error')).toHaveCount(0);
  await expect(page.getByTestId('lc-answer')).toHaveText('The generator repeats after only 5 numbers, although m = 31.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=lcg&seed=7');
  const set = practiceSet(7, 5, ['lcg']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Linear congruential generator');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
