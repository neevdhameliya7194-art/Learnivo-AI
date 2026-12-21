import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The overfitting lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Overfitting lab: training against cross-validation error, the degree to pick, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('leave-one-out');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 482');
  await page.getByTestId('lab-overfitting').click();
  await expect(page).toHaveURL(/\/lab\/overfit$/);

  await expect(page.getByTestId('ov-answer')).toHaveText('Pick degree 2: its 5-fold cross-validation error 0.1767 is the lowest. Training error keeps falling to 0.03889 at degree 6, but cross-validation error rises to 3.819: higher degrees overfit.');
  await expect(page.getByTestId('lab-note')).toHaveText('Degree 0: training error 29.98, 5-fold cross-validation error 32.5. Both errors are higher than at degree 2: underfitting, the curve is too simple.');
  await expect(page.getByTestId('ov-poly')).toHaveText('y = 2.79');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Degree 2: training error 0.08157, 5-fold cross-validation error 0.1767. The lowest cross-validation error: the degree to pick.');
  await expect(page.getByTestId('ov-poly')).toHaveText('y = 0.4947x² − 3.018x + 2.271');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Degree 3: training error 0.06696, 5-fold cross-validation error 0.2147. The training error is lower than at degree 2, but the cross-validation error is higher: overfitting, the curve chases the noise.');
  await expect(page.getByTestId('ov-folds-detail')).toContainText('fold 1 holds out points 1, 6 (squared error 0.619); fold 2 holds out points 2, 7 (squared error 0.243)');
  await expect(page.getByTestId('ov-table')).toContainText('Degree 2: training 0.08157, cross-validation 0.1767  ← lowest');
  await both(page, '/lab/overfit noisy parabola', findings);

  await page.getByTestId('ov-example-1').click();
  await expect(page.getByTestId('ov-answer')).toHaveText('Pick degree 1: its 4-fold cross-validation error 0.031 is the lowest. Training error keeps falling to 0.01528 at degree 5, but cross-validation error rises to 4.749: higher degrees overfit.');
  await page.getByTestId('ov-example-2').click();
  await expect(page.getByTestId('ov-answer')).toHaveText('Pick degree 1: its leave-one-out cross-validation error 0.04676 is the lowest. Training error keeps falling to 0.01515 at degree 3, but cross-validation error rises to 0.1566: higher degrees overfit.');
  await both(page, '/lab/overfit leave-one-out', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ov-folds').fill('7');
  await expect(page.getByTestId('ov-error')).toContainText('The number of folds is a whole number from 2 to 6 (the number of points; 6 is leave-one-out).');
  await expect(page.getByTestId('ov-answer')).toContainText('leave-one-out cross-validation error 0.04676');
  await page.getByTestId('ov-folds').fill('3');
  await expect(page.getByTestId('ov-error')).toHaveCount(0);
  await expect(page.getByTestId('ov-answer')).toHaveText('Pick degree 1: its 3-fold cross-validation error 0.03804 is the lowest. Training error keeps falling to 0.01515 at degree 3, but cross-validation error rises to 0.3512: higher degrees overfit.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=overfit&seed=7');
  const set = practiceSet(7, 5, ['overfit']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Overfitting and cross-validation');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
