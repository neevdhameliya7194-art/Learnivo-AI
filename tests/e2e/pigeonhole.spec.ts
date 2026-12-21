import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The pigeonhole principle lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Pigeonhole principle lab: guaranteed count, proof, items needed, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('pigeonhole');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 466');
  await page.getByTestId('lab-pigeonhole').click();
  await expect(page).toHaveURL(/\/lab\/pigeonhole$/);

  await expect(page.getByTestId('pgh-answer')).toHaveText('Putting 13 items into 12 boxes, some box must hold at least ⌈13/12⌉ = 2. To be sure one box holds 2, you need 12 × (2 − 1) + 1 = 13 items, so 13 is enough.');
  await expect(page.getByTestId('pgh-proof')).toHaveText('If every box held at most 1, the 12 boxes would hold at most 12 × 1 = 12 items, fewer than 13. So some box holds 2 or more.');
  await expect(page.getByTestId('pgh-tight')).toHaveText('The even spread puts 2 in 1 box and 1 in the other 11, so no box has to hold more than 2.');
  await both(page, '/lab/pigeonhole months', findings);

  await page.getByTestId('pgh-example-2').click();
  await expect(page.getByTestId('pgh-answer')).toHaveText('Putting 100 items into 7 boxes, some box must hold at least ⌈100/7⌉ = 15. To be sure one box holds 15, you need 7 × (15 − 1) + 1 = 99 items, so 100 is enough.');
  await expect(page.getByTestId('pgh-tight')).toHaveText('The even spread puts 15 in 2 boxes and 14 in the other 5, so no box has to hold more than 15.');
  await both(page, '/lab/pigeonhole students', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('pgh-k').fill('0');
  await expect(page.getByTestId('pgh-error')).toHaveText('The number of boxes is a whole number from 1 to 10,000. Showing the last answer that worked.');
  await expect(page.getByTestId('pgh-answer')).toContainText('⌈100/7⌉ = 15');
  await page.getByTestId('pgh-n').fill('5000');
  await page.getByTestId('pgh-k').fill('40');
  await page.getByTestId('pgh-r').fill('200');
  await expect(page.getByTestId('pgh-error')).toHaveCount(0);
  await expect(page.getByTestId('pgh-verdict')).toHaveText('5,000 < 7,961, so 5,000 items are not enough: they can be spread with at most 125 in a box, and 125 < 200.');
  await expect(page.getByTestId('pgh-tight')).toHaveText('Putting 125 in each of the 40 boxes shows that no box has to hold more than 125.');
  await expect(page.getByTestId('pgh-drawn')).toHaveText('Showing the first 20 of 40 boxes.');
  await both(page, '/lab/pigeonhole not enough', findings);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=pigeonhole&seed=7');
  const set = practiceSet(7, 5, ['pigeonhole']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Pigeonhole principle');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
