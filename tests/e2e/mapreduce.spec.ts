import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The MapReduce lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('MapReduce lab: map, combine, shuffle, reduce, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('mapreduce');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 688');
  await page.getByTestId('lab-mapreduce').click();
  await expect(page).toHaveURL(/\/lab\/mapreduce$/);

  await expect(page.getByTestId('mr-answer')).toHaveText('9 words give 4 different words; 9 pairs cross the network (a combiner would cut this to 8). Most frequent: "car", 3 times.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Reduce: each reducer sorts its words and adds up the values: 4 different words, the most frequent being "car" (3).');
  await expect(page.getByTestId('mr-load')).toHaveText('Pairs received: R0 2, R1 3, R2 4.');
  await both(page, '/lab/mapreduce animals', findings);
  await page.getByTestId('mr-comb-on').click();
  await expect(page.getByTestId('mr-answer')).toHaveText('9 words give 4 different words; 8 pairs cross the network with the combiner instead of 9. Most frequent: "car", 3 times.');
  await expect(page.getByTestId('mr-sent')).toContainText('M2: (car, 2) (river, 1)');
  await page.getByTestId('mr-example-2').click();
  await expect(page.getByTestId('mr-answer')).toContainText('9 pairs cross the network with the combiner instead of 15.');
  for (let i = 0; i < 3; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toContainText('Shuffle: each pair goes to reducer hash(word) mod 3');
  await both(page, '/lab/mapreduce skew', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('mr-reducers').fill('9');
  await expect(page.getByTestId('mr-error')).toContainText('The number of reducers must be a whole number from 1 to 5.');
  await expect(page.getByTestId('mr-answer')).toContainText('instead of 15');
  await page.getByTestId('mr-reducers').fill('1');
  await expect(page.getByTestId('mr-error')).toHaveCount(0);
  await expect(page.getByTestId('mr-load')).toHaveText('Pairs received: R0 9.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=mapreduce&seed=7');
  const set = practiceSet(7, 5, ['mapreduce']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('MapReduce word count');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
