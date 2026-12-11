import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The k-means lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('k-means lab: textbook example, 1-D, metric, tie, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('k-means');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 149');
  await page.getByTestId('lab-k-means').click();
  await expect(page).toHaveURL(/\/lab\/kmeans$/);

  await expect(page.getByTestId('kmeans-answer')).toHaveText('Settled after 4 passes');
  await expect(page.getByTestId('kmeans-cluster')).toHaveText(['C1: points 1, 4, 8; centroid (3.667, 9)', 'C2: points 3, 5, 6; centroid (7, 4.333)', 'C3: points 2, 7; centroid (1.5, 3.5)']);
  await expect(page.getByTestId('kmeans-sse')).toHaveText('Sum of squared distances to the centroids (SSE) = 14.333');
  await expect(page.getByTestId('kmeans-updated').first()).toHaveText('New centroids: C1 = (2, 10), C2 = (6, 6), C3 = (1.5, 3.5)');
  await expect(page.getByTestId('kmeans-moved')).toHaveText(['Every point joins its nearest starting centroid.', 'Changed cluster: point 8.', 'Changed cluster: point 4.', 'No point changed cluster, so the algorithm stops.']);
  await expect(page.getByTestId('kmeans-table')).toHaveCount(4);
  await both(page, '/lab/kmeans 2-D', findings);

  await page.getByTestId('kmeans-metric-manhattan').click();
  await expect(page.getByTestId('kmeans-cluster').first()).toHaveText('C1: points 1, 4, 8; centroid (3.667, 9)');
  await page.getByTestId('kmeans-metric-euclidean').click();

  await page.getByTestId('kmeans-example-1').click();
  await expect(page.getByTestId('kmeans-answer')).toHaveText('Settled after 5 passes');
  await expect(page.getByTestId('kmeans-cluster')).toHaveText(['C1: points 1, 2, 3, 4, 5, 8; centroid 7', 'C2: points 6, 7, 9; centroid 25']);
  await both(page, '/lab/kmeans 1-D', findings);

  await page.getByTestId('kmeans-example-3').click();
  await expect(page.getByTestId('kmeans-cluster')).toHaveText(['C1: points 1, 3; centroid 2.5', 'C2: points 2, 4; centroid 8']);
  await expect(page.getByTestId('kmeans-note').first()).toHaveText('Point 3 is equally near more than one centroid; it goes to the lower-numbered cluster, C1.');

  // Mistakes keep the last result.
  await page.getByTestId('kmeans-starts').fill('1 9');
  await expect(page.getByTestId('kmeans-error')).toContainText('There is no point 9; the points are numbered 1 to 4.');
  await expect(page.getByTestId('kmeans-cluster').first()).toHaveText('C1: points 1, 3; centroid 2.5');
  await page.getByTestId('kmeans-starts').fill('1 4');
  await page.getByTestId('kmeans-points').fill('0 10 x');
  await expect(page.getByTestId('kmeans-error')).toContainText('"x" is not a number.');
  await page.getByTestId('kmeans-points').fill('1 2 9 10');
  await expect(page.getByTestId('kmeans-cluster')).toHaveText(['C1: points 1, 2; centroid 1.5', 'C2: points 3, 4; centroid 9.5']);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=kmeans&seed=3');
  const set = practiceSet(3, 5, ['kmeans']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('k-means centroids');
    await page.getByTestId('practice-answer').fill(q.answer.replace(' ', ', '));
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
