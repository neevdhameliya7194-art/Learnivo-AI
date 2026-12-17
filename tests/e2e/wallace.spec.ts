import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Wallace tree lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Wallace tree lab: carry-save stages, the final adder, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('wallace');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 339');
  await page.getByTestId('lab-wallace').click();
  await expect(page).toHaveURL(/\/lab\/wallace$/);

  await expect(page.getByTestId('wt-answer')).toHaveText('13 × 11 = 143: 4 partial products reduced to two in 2 carry-save stages (5 full and 3 half adders), then one 8-bit adder.');
  await expect(page.getByTestId('lab-note')).toHaveText('4 partial products: row i is A shifted left i places when bit i of B is 1, else zeros. 16 AND gates make all 16 bits at once.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Stage 1: 4 rows in 1 group of three, 1 passed down. 2 full adders (columns with three bits) and 2 half adders (columns with two) work in parallel: 4 rows → 3.');
  await expect(page.getByTestId('wt-rows')).toContainText('PP3: passed down unchanged');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Final adder: 01101111 + 00100000 = 10001111 = 143. One 8-bit carry-propagate adder adds the last two rows.');
  await both(page, '/lab/wallace 4-bit final adder', findings);

  await page.getByTestId('wt-example-1').click();
  await expect(page.getByTestId('wt-answer')).toHaveText('181 × 107 = 19367: 8 partial products reduced to two in 4 carry-save stages (38 full and 15 half adders), then one 16-bit adder.');
  await expect(page.getByTestId('wt-line').nth(3)).toHaveText('A carry-save array adds one partial product per level, so it needs n − 2 = 6 levels; the Wallace tree needs 4. Both end with the same 16-bit adder.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Stage 2: 6 rows in 2 groups of three. 13 full adders (columns with three bits) and 3 half adders (columns with two) work in parallel: 6 rows → 4.');
  await both(page, '/lab/wallace 8-bit stage 2', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('wt-b').fill('300');
  await expect(page.getByTestId('wt-error')).toContainText('The multiplier B = 300 does not fit in 8 bits. Use 0 to 255.');
  await expect(page.getByTestId('wt-answer')).toContainText('181 × 107 = 19367');
  await page.getByTestId('wt-bits').fill('5');
  await page.getByTestId('wt-a').fill('9');
  await page.getByTestId('wt-b').fill('0b111');
  await expect(page.getByTestId('wt-error')).toHaveCount(0);
  await expect(page.getByTestId('wt-answer')).toHaveText('9 × 7 = 63: 5 partial products reduced to two in 3 carry-save stages (11 full and 4 half adders), then one 10-bit adder.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=wallace&seed=7');
  const set = practiceSet(7, 5, ['wallace']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Wallace tree multiplier');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
