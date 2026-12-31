import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The release planning lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Release planning lab: velocity range, will/might/won’t, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('worst-three');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 820');
  await page.getByTestId('lab-release').click();
  await expect(page).toHaveURL(/\/lab\/relplan$/);

  await expect(page.getByTestId('rp-answer')).toHaveText('In 4 sprints: 8 items will be done, 2 might be, 0 will not. Velocity 18.33 / 20.5 / 22.67 points (worst three / mean / best three); the whole backlog of 86 points needs 4 to 5 sprints.');
  await expect(page.getByTestId('rp-caps')).toHaveText('In 4 sprints the team finishes about 73.33 points at worst and 90.67 at best (4 × 18.33 and 4 × 22.67).');
  await expect(page.getByTestId('lab-note')).toHaveText('Item 1, Login (5 points): running total 5; ≤ 4 × 18.33 = 73.33, so it will be done even at the slow pace. At the expected 20.5 points a sprint it is done in sprint 1.');
  for (let i = 0; i < 9; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Item 10, Reports (8 points): running total 86; more than 73.33 but ≤ 4 × 22.67 = 90.67, so it might be done. At the expected 20.5 points a sprint it is done in sprint 5.');
  await expect(page.getByTestId('rp-table')).toContainText('might');
  await both(page, '/lab/relplan shop app', findings);

  await page.getByTestId('rp-example-2').click();
  await expect(page.getByTestId('rp-answer')).toHaveText('In 3 sprints: 2 items will be done, 4 might be, 0 will not. Velocity 12.33 / 19 / 24.33 points (worst three / mean / best three); the whole backlog of 67 points needs 3 to 6 sprints.');
  await expect(page.getByTestId('lab-note')).toContainText('It is bigger than one sprint at 19 points: split it.');
  await both(page, '/lab/relplan unsteady', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('rp-items').fill('Login:five');
  await expect(page.getByTestId('rp-error')).toContainText('"Login:five" should be points, or a short name, a colon and points, such as Login:5.');
  await expect(page.getByTestId('rp-answer')).toContainText('needs 3 to 6 sprints');
  await page.getByTestId('rp-vel').fill('8 10 9 7');
  await page.getByTestId('rp-items').fill('3 5 2 8 5 3 5');
  await expect(page.getByTestId('rp-error')).toHaveCount(0);
  await expect(page.getByTestId('rp-answer')).toHaveText('In 3 sprints: 5 items will be done, 1 might be, 1 will not. Velocity 8 / 8.5 / 9 points (worst three / mean / best three); the whole backlog of 31 points needs 4 sprints.');
  await expect(page.getByTestId('rp-table')).toContainText('won’t');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=relplan&seed=7');
  const set = practiceSet(7, 5, ['relplan']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Release planning');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
