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

test('R-tree lab: inserting, splitting, window search, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('r-tree');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 623');
  await page.getByTestId('lab-r-tree').click();
  await expect(page).toHaveURL(/\/lab\/rtree$/);

  await expect(page.getByTestId('rt-answer')).toHaveText('The window holds A, B, C. The search opens 4 of 7 nodes.');
  await expect(page.getByTestId('lab-note')).toHaveText('Insert A (12, 18). It starts the first leaf.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Insert J (75, 15). It goes into the rectangle of A B C I, which grows least: by 270. It goes into the rectangle of A I, which grows least: by 219.');
  await both(page, '/lab/rtree town', findings);
  await page.getByTestId('rt-example-1').click();
  await expect(page.getByTestId('rt-answer')).toHaveText('No point lies in the window. The search opens 4 of 7 nodes.');
  await page.getByTestId('rt-example-3').click();
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('rt-line').first()).toHaveText('Opened: root, R1, R3, R4, R2, R6.');
  await both(page, '/lab/rtree sixteen', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('rt-example-0').click();
  await page.getByTestId('rt-window').fill('5 5 35');
  await expect(page.getByTestId('rt-error')).toHaveText('The window needs 4 numbers from 0 to 100: left, bottom, right, top. Showing the last answer that worked.');
  await expect(page.getByTestId('rt-answer')).toHaveText('The window holds A, B, C. The search opens 4 of 7 nodes.');
  await page.getByTestId('rt-window').fill('40 40 50 50');
  await expect(page.getByTestId('rt-error')).toHaveCount(0);
  await expect(page.getByTestId('rt-answer')).toContainText('No point lies in the window.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=rtree&seed=7');
  const set = practiceSet(7, 5, ['rtree']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('R-tree');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
