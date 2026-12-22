import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The basic-block optimisation lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Basic-block optimisation lab: propagation, folding, dead code, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('copy propagation');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 542');
  await page.getByTestId('lab-basic-block').click();
  await expect(page).toHaveURL(/\/lab\/blockopt$/);

  await expect(page.getByTestId('bo-answer')).toHaveText(
    'The block goes from 8 instructions to 2: c = 8 + x; y = c + 12. Changes: 5 constants propagated, 3 copies propagated, 2 constant folds, 2 algebraic simplifications, 6 dead assignments removed.',
  );
  await expect(page.getByTestId('bo-rounds')).toHaveText('2 rounds of a forward pass and a backward pass; the last round changes nothing.');
  await expect(page.getByTestId('lab-note')).toHaveText('The block as written: 8 instructions; live at exit: y.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Line 2: b = a * 2 becomes b = 8 (a is 4; folded to 8).');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText(
    'Dead code: lines 1 (a = 4), 2 (b = 8), 4 (d = c), 5 (e = c), 6 (f = c), 7 (g = 12) are removed: the value is never used later and is not live at exit.',
  );
  await both(page, '/lab/blockopt textbook', findings);

  await page.getByTestId('bo-example-1').click();
  await expect(page.getByTestId('bo-answer')).toHaveText('The block goes from 5 instructions to 3: t2 = a + b; t3 = a * 7; x = t2 − t3. Changes: 1 constant propagated, 2 copies propagated, 2 dead assignments removed.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Line 4: t3 = t1 * a becomes t3 = t1 * 7 (a is 7).');

  await page.getByTestId('bo-example-3').click();
  await expect(page.getByTestId('bo-answer')).toHaveText('The block goes from 5 instructions to 2: c = 6 / 0; e = −1. Changes: 4 constants propagated, 2 constant folds, 3 dead assignments removed.');
  await both(page, '/lab/blockopt division by zero', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('bo-code').fill('a = b % c');
  await expect(page.getByTestId('bo-error')).toHaveText('Line 1: write x = y, or x = y op z with op one of + − * /, using names and whole numbers. Showing the last answer that worked.');
  await expect(page.getByTestId('bo-answer')).toContainText('e = −1');
  await page.getByTestId('bo-code').fill('a = b + c\nd = a');
  await page.getByTestId('bo-live').fill('a d');
  await expect(page.getByTestId('bo-error')).toHaveCount(0);
  await expect(page.getByTestId('bo-answer')).toHaveText('Nothing to optimise: all 2 instructions stay as written.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=blockopt&seed=7');
  const set = practiceSet(7, 5, ['blockopt']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Basic-block optimisation');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
