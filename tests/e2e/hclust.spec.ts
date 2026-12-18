import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The hierarchical clustering lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Hierarchical clustering lab: linkages, steps, the matrix, the cut, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('dendrogram');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 365');
  await page.getByTestId('lab-hierarchical').click();
  await expect(page).toHaveURL(/\/lab\/hclust$/);

  await expect(page.getByTestId('hc-answer')).toHaveText('Merge heights 0.5, 0.7071, 1, 1.414, 2.5; 2 clusters: {A, B}, {C, D, E, F}.');
  await expect(page.getByTestId('hc-line').nth(1)).toHaveText('Step 1: merge D and F at distance 0.5');
  await expect(page.getByTestId('hc-matrix')).toContainText('0.5');
  await both(page, '/lab/hclust single', findings);

  await page.getByTestId('hc-complete').click();
  await expect(page.getByTestId('hc-line').nth(4)).toHaveText('Step 4: merge C and {D, E, F} at distance 2.5');
  await page.getByTestId('hc-manhattan').click();
  await page.getByTestId('hc-single').click();
  await expect(page.getByTestId('hc-answer')).toHaveText('Merge heights 0.5, 1, 1, 2, 3.5; 2 clusters: {A, B}, {C, D, E, F}.');
  await page.getByTestId('hc-euclidean').click();

  await page.getByTestId('hc-example-2').click();
  await expect(page.getByTestId('hc-answer')).toHaveText('Merge heights 1, 2, 4, 6, 7.5, 17, 29.71; 3 clusters: {A, B, C, E}, {D, F, G}, H.');
  await expect(page.getByTestId('hc-line').nth(8)).toHaveText('Cut into 3 clusters: any height between 7.5 and 17 gives {A, B, C, E}, {D, F, G}, H');
  await both(page, '/lab/hclust average', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('hc-k').fill('9');
  await expect(page.getByTestId('hc-error')).toContainText('Cut into 1 to 8 clusters (there are 8 points). Showing the last answer that worked.');
  await expect(page.getByTestId('hc-answer')).toContainText('3 clusters: {A, B, C, E}');
  await page.getByTestId('hc-k').fill('3');
  await expect(page.getByTestId('hc-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=hclust&seed=7');
  const set = practiceSet(7, 5, ['hclust']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Hierarchical clustering');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
