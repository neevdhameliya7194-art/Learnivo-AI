import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Sequential test lab: lines, stopping, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('sprt');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 814');
  await page.getByTestId('lab-wald’s').click();
  await expect(page).toHaveURL(/\/lab\/sprt$/);

  await expect(page.getByTestId('spr-answer')).toHaveText('Stop after item 10, with 3 defective: refuse the batch.');
  await expect(page.getByTestId('spr-spare')).toHaveText('The last 6 items were not needed.');
  await expect(page.getByTestId('spr-high')).toHaveText('Refuse when the count reaches 0.1103·n + 1.855.');
  await expect(page.getByTestId('spr-low')).toHaveText('Accept when the count is 0.1103·n − 1.445 or less. That needs at least 14 items.');
  await expect(page.getByTestId('spr-table')).toContainText('23.6');
  await expect(page.getByTestId('spr-fixed')).toHaveText('A test with a fixed size needs 38 items every time for the same two risks, and refuses at 5 or more defective.');
  await both(page, '/lab/sprt bad batch', findings);
  await page.getByTestId('spr-example-2').click();
  await expect(page.getByTestId('spr-answer')).toHaveText('No decision after 15 items, with 2 defective. Test another one.');
  await page.getByTestId('spr-add-bad').click();
  await page.getByTestId('spr-add-bad').click();
  await expect(page.getByTestId('spr-answer')).toHaveText('Stop after item 17, with 4 defective: refuse the batch.');
  // Mistakes keep the last answer.
  await page.getByTestId('spr-p1').fill('6');
  await expect(page.getByTestId('spr-error')).toHaveText('The share in a bad batch must be at least 5 points higher than in a good one. Showing the last answer that worked.');
  await expect(page.getByTestId('spr-answer')).toHaveText('Stop after item 17, with 4 defective: refuse the batch.');
  await page.getByTestId('spr-p1').fill('20');
  await expect(page.getByTestId('spr-error')).toHaveCount(0);
  await page.getByTestId('spr-example-3').click();
  await expect(page.getByTestId('spr-answer')).toHaveText('Stop after item 16, with 13 defective: refuse the batch.');
  await both(page, '/lab/sprt larger shares', findings);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=sprt&seed=7');
  const set = practiceSet(7, 5, ['sprt']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Sequential testing (SPRT)');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
