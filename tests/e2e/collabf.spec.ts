import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The collaborative filtering lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Collaborative filtering lab: Pearson and cosine neighbours, overlap, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('recommending');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 665');
  await page.getByTestId('lab-collaborative').click();
  await expect(page).toHaveURL(/\/lab\/collabf$/);

  await expect(page.getByTestId('clf-answer')).toHaveText('Predicted rating for user 1, item 5: 4.872, from U2 (0.8528), U3 (0.7071) by Pearson similarity.');
  await expect(page.getByTestId('clf-formula')).toHaveText("4 (U1's mean) + 1.36 ÷ 1.56 = 4.872");
  await expect(page.getByTestId('clf-table-out')).toContainText('−0.7921');
  await both(page, '/lab/collabf pearson', findings);

  await page.getByTestId('clf-example-1').click();
  await expect(page.getByTestId('clf-answer')).toHaveText('Predicted rating for user 1, item 5: 4.009, from U3 (0.9922), U2 (0.9753) by cosine similarity.');
  await expect(page.getByTestId('clf-table-out')).toContainText('not in the top 2');
  await page.getByTestId('clf-example-2').click();
  await expect(page.getByTestId('clf-answer')).toHaveText('Predicted rating for user 1, item 3: 3.113, from U6 (1), U5 (0.9707) by Pearson similarity.');
  await page.getByTestId('clf-example-3').click();
  await expect(page.getByTestId('clf-answer')).toHaveText('Predicted rating for user 1, item 4: 4.25, from U3 (1) by Pearson similarity.');
  await expect(page.getByTestId('clf-table-out')).toContainText('only 1 item in common');
  await expect(page.getByTestId('clf-table-out')).toContainText('no spread in the common ratings');
  await both(page, '/lab/collabf overlap', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('clf-item').fill('3');
  await expect(page.getByTestId('clf-error')).toHaveText('User 1 has already rated item 3 (2). Pick a cell with -. Showing the last answer that worked.');
  await expect(page.getByTestId('clf-answer')).toContainText('4.25');
  await page.getByTestId('clf-item').fill('4');
  await page.getByTestId('clf-method-cosine').click();
  await expect(page.getByTestId('clf-error')).toHaveCount(0);
  await expect(page.getByTestId('clf-answer')).toHaveText('Predicted rating for user 1, item 4: 3.54, from U3 (1), U4 (0.9487) by cosine similarity.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=collabf&seed=7');
  const set = practiceSet(7, 5, ['collabf']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Collaborative filtering');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
