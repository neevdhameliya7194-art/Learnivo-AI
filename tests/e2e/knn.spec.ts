import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The kNN lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('kNN lab: textbook example, metric, three classes, a tied vote, one feature, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('nearest');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 121');
  await page.getByTestId('lab-nearest').click();
  await expect(page).toHaveURL(/\/lab\/knn$/);

  await expect(page.getByTestId('knn-answer')).toHaveText('(3, 7) is classed as Good');
  await expect(page.getByTestId('knn-votes')).toHaveText('Votes among the 3 nearest: Good 2, Bad 1');
  await expect(page.getByTestId('knn-step')).toHaveText(['1. d = √((7 − 3)² + (7 − 7)²) = 4', '2. d = √((7 − 3)² + (4 − 7)²) = 5', '3. d = √((3 − 3)² + (4 − 7)²) = 3', '4. d = √((1 − 3)² + (4 − 7)²) = 3.606']);
  await expect(page.getByTestId('knn-nearest')).toHaveText('Nearest 3: example 3 (Good, 3), example 4 (Good, 3.606), example 1 (Bad, 4).');
  await both(page, '/lab/knn tissue', findings);

  await page.getByTestId('knn-metric-manhattan').click();
  await expect(page.getByTestId('knn-step').nth(1)).toHaveText('2. d = |7 − 3| + |4 − 7| = 7');
  await expect(page.getByTestId('knn-answer')).toHaveText('(3, 7) is classed as Good');
  await page.getByTestId('knn-metric-euclidean').click();

  await page.getByTestId('knn-example-1').click();
  await expect(page.getByTestId('knn-answer')).toHaveText('(3, 5) is classed as C');
  await page.getByTestId('knn-example-2').click();
  await expect(page.getByTestId('knn-answer')).toHaveText('(0, 0) is classed as Good');
  await expect(page.getByTestId('knn-note').first()).toHaveText('Bad and Good each have 2 votes. The tie goes to Good, the class of the nearest of them; choosing an odd k avoids ties with two classes.');
  await both(page, '/lab/knn tie', findings);
  await page.getByTestId('knn-example-3').click();
  await expect(page.getByTestId('knn-answer')).toHaveText('168 is classed as Tall');
  await expect(page.getByTestId('knn-votes')).toHaveText('Votes among the 3 nearest: Tall 2, Short 1');

  // Mistakes keep the last result.
  await page.getByTestId('knn-k').fill('9');
  await expect(page.getByTestId('knn-error')).toContainText('k cannot be more than the 6 training examples.');
  await expect(page.getByTestId('knn-answer')).toHaveText('168 is classed as Tall');
  await page.getByTestId('knn-k').fill('1');
  await expect(page.getByTestId('knn-answer')).toHaveText('168 is classed as Tall');
  await expect(page.getByTestId('knn-note').first()).toContainText('With k = 1');
  await page.getByTestId('knn-point').fill('168, 2');
  await expect(page.getByTestId('knn-error')).toContainText('The new point needs 1 number, like the training examples.');
  await page.getByTestId('knn-point').fill('158');
  await expect(page.getByTestId('knn-answer')).toHaveText('158 is classed as Short');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=knn&seed=5');
  const set = practiceSet(5, 5, ['knn']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('k-nearest neighbours');
    await page.getByTestId('practice-answer').fill(q.answer.toLowerCase());
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
