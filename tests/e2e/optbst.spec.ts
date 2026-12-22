import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The optimal BST lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Optimal BST lab: w, c and r tables, the tree, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('optimal binary');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 495');
  await page.getByTestId('lab-optimal').click();
  await expect(page).toHaveURL(/\/lab\/optbst$/);

  await expect(page.getByTestId('ob-answer')).toHaveText('The optimal tree has root if with cost c(0, 4) = 32 and total weight w(0, 4) = 16, so a search makes 2 comparisons on average.');
  await expect(page.getByTestId('ob-levels')).toHaveText('Levels: do 2, if 1, int 2, while 3. Cost = Σ p × level + Σ q × (gap level − 1).');
  await expect(page.getByTestId('ob-clrs')).toHaveText('Counting the last comparison at a gap too (as CLRS does) adds Σq = 8: 40.');
  await expect(page.getByTestId('lab-note')).toHaveText('j − i = 1: (0, 1): w = 8; roots do 0; c = 0 + 8 = 8, r = do. (1, 2): w = 7; roots if 0; c = 0 + 7 = 7, r = if. (2, 3): w = 3; roots int 0; c = 0 + 3 = 3, r = int. (3, 4): w = 3; roots while 0; c = 0 + 3 = 3, r = while.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('j − i = 2: (0, 2): w = 12; roots do 7, if 8; c = 7 + 12 = 19, r = do. (1, 3): w = 9; roots if 3, int 7; c = 3 + 9 = 12, r = if. (2, 4): w = 5; roots int 3, while 3; c = 3 + 5 = 8, r = int.');
  await expect(page.getByTestId('ob-table')).toContainText('(0, 2)');
  await expect(page.getByTestId('ob-table')).not.toContainText('(0, 3)');
  await both(page, '/lab/optbst horowitz', findings);

  await page.getByTestId('ob-example-1').click();
  await expect(page.getByTestId('ob-answer')).toHaveText('The optimal tree has root c with cost c(0, 4) = 1.7 and total weight w(0, 4) = 1, so a search makes 1.7 comparisons on average.');
  await expect(page.getByTestId('ob-clrs')).toHaveCount(0);

  await page.getByTestId('ob-example-2').click();
  await expect(page.getByTestId('ob-answer')).toHaveText('The optimal tree has root k2 with cost c(0, 5) = 2.35 and total weight w(0, 5) = 1, so a search makes 2.35 comparisons on average.');
  await expect(page.getByTestId('ob-clrs')).toHaveText('Counting the last comparison at a gap too (as CLRS does) adds Σq = 0.4: 2.75.');
  await expect(page.getByTestId('ob-levels')).toHaveText('Levels: k1 2, k2 1, k3 4, k4 3, k5 2. Cost = Σ p × level + Σ q × (gap level − 1).');

  // Mistakes keep the last answer.
  await page.getByTestId('ob-keys').fill('k1, k3, k2, k4, k5');
  await expect(page.getByTestId('ob-error')).toHaveText('Keys must be in increasing order: "k2" should come before "k3". Showing the last answer that worked.');
  await expect(page.getByTestId('ob-answer')).toContainText('root k2 with cost c(0, 5) = 2.35');
  await page.getByTestId('ob-keys').fill('k1, k2, k3, k4, k5');
  await page.getByTestId('ob-q').fill('0.05 0.10');
  await expect(page.getByTestId('ob-error')).toHaveText('Give 6 failure weights q (one for each gap, from before the first key to after the last) or leave them blank; this has 2. Showing the last answer that worked.');
  await page.getByTestId('ob-q').fill('');
  await expect(page.getByTestId('ob-error')).toHaveCount(0);

  await page.getByTestId('ob-example-3').click();
  await expect(page.getByTestId('ob-answer')).toHaveText('The optimal tree has root 3 with cost c(0, 7) = 67 and total weight w(0, 7) = 29, so a search makes 2.31 comparisons on average.');
  await both(page, '/lab/optbst seven keys', findings);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=optbst&seed=7');
  const set = practiceSet(7, 5, ['optbst']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Optimal binary search tree');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
