import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The three-way merge lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Three-way merge lab: clean merge, conflicts, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('ancestor conflicts');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 806');
  await page.getByTestId('lab-three-way').click();
  await expect(page).toHaveURL(/\/lab\/merge3$/);

  await expect(page.getByTestId('mg-answer')).toHaveText('Clean merge: 1 change from ours, 1 change from theirs.');
  await expect(page.getByTestId('mg-line').nth(2)).toHaveText('After base line 1 only ours added 1 line: take ours.');
  await expect(page.getByTestId('mg-merged')).toHaveCount(6);
  await expect(page.getByTestId('mg-merged').nth(5)).toHaveText('return round(s, 2)');
  await both(page, '/lab/merge3 clean', findings);

  await page.getByTestId('mg-example-1').click();
  await expect(page.getByTestId('mg-answer')).toHaveText('1 conflict to resolve by hand; 1 change from theirs merged automatically.');
  await expect(page.getByTestId('mg-merged')).toHaveText(['<<<<<<< ours', 'timeout = 60', '=======', 'timeout = 45', '>>>>>>> theirs', 'retries = 3', 'log = on']);
  await both(page, '/lab/merge3 conflict', findings);

  await page.getByTestId('mg-example-2').click();
  await expect(page.getByTestId('mg-answer')).toHaveText('1 conflict to resolve by hand; 1 change made the same way on both sides merged automatically.');
  await expect(page.getByTestId('mg-line').nth(3)).toHaveText('At base line 4 ours changed it to 2 lines and theirs deleted it, differently: conflict, marked for you to resolve.');

  // Mistakes keep the last answer.
  await page.getByTestId('mg-ours').fill(Array(41).fill('x').join('\n'));
  await expect(page.getByTestId('mg-error')).toContainText('Keep ours to 40 lines or fewer.');
  await expect(page.getByTestId('mg-answer')).toHaveText('1 conflict to resolve by hand; 1 change made the same way on both sides merged automatically.');
  await page.getByTestId('mg-ours').fill('apples\nbananas\ncherries\ndates');
  await expect(page.getByTestId('mg-error')).toHaveCount(0);
  await expect(page.getByTestId('mg-answer')).toHaveText('Clean merge: 2 changes from theirs.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=merge3&seed=7');
  const set = practiceSet(7, 5, ['merge3']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Three-way merge');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
