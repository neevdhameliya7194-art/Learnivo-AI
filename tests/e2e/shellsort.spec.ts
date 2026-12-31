import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Shell sort lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Shell sort lab: passes, gap sequences, unlucky gaps, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('hibbard');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 787');
  await page.getByTestId('lab-shell').click();
  await expect(page).toHaveURL(/\/lab\/shellsort$/);

  await expect(page.getByTestId('sh-answer')).toHaveText('Sorted: 10 14 19 27 33 35 42 44. Gaps 4, 2, 1 take 19 comparisons and 7 shifts. Plain insertion sort takes 18 and 13, so Shell sort needs 1 more comparison here.');
  await expect(page.getByTestId('lab-note')).toHaveText('Pass 1, gap 4: 4 groups, each sorted by insertion. 14 moves from place 5 to place 1; 19 moves from place 6 to place 2; 27 moves from place 7 to place 3.');
  await both(page, '/lab/shellsort gap 4', findings);
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('sh-pass')).toHaveText('Gap 2');
  await expect(page.getByTestId('lab-note')).toHaveText('Pass 2, gap 2: 2 groups, each sorted by insertion. 10 moves from place 4 to place 2.');

  // The same list with Knuth's gaps, then a long reversed list where the strides pay off.
  await page.getByTestId('sh-kind-knuth').click();
  await expect(page.getByTestId('sh-answer')).toContainText('Gaps 4, 1 take');
  await page.getByTestId('sh-example-1').click();
  await expect(page.getByTestId('sh-answer')).toContainText('Gaps 13, 4, 1 take 45 comparisons and 22 shifts. Plain insertion sort takes 120 and 120, so Shell sort needs 75 fewer comparisons here.');
  await both(page, '/lab/shellsort reversed', findings);

  await page.getByTestId('sh-example-3').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Pass 1, gap 8: 8 groups, each sorted by insertion. Nothing moves.');
  await expect(page.getByTestId('sh-answer')).toContainText('needs 34 more comparisons here.');
  await both(page, '/lab/shellsort unlucky gaps', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('sh-gaps').fill('8 2');
  await expect(page.getByTestId('sh-error')).toHaveText('The last gap must be 1; without that pass the list may not end up sorted. Showing the last answer that worked.');
  await expect(page.getByTestId('sh-answer')).toContainText('Gaps 8, 4, 2, 1');
  await page.getByTestId('sh-gaps').fill('7 3 1');
  await expect(page.getByTestId('sh-error')).toHaveCount(0);
  await expect(page.getByTestId('sh-answer')).toContainText('Gaps 7, 3, 1 take');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=shellsort&seed=7');
  const set = practiceSet(7, 5, ['shellsort']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Shell sort');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
