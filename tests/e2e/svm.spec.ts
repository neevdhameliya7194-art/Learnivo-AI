import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The SVM lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Support vector machine lab: widest margin, support vectors, a new point, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('widest street');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 469');
  await page.getByTestId('lab-support').click();
  await expect(page).toHaveURL(/\/lab\/svm$/);

  await expect(page.getByTestId('sv-answer')).toHaveText('Maximum-margin line x − 2 = 0, margin width 2, with 3 support vectors: +(3, 1), +(3, −1), −(1, 0).');
  await expect(page.getByTestId('sv-line').nth(2)).toHaveText('Scale so the support vectors give ±1: w = u × 2/gap = (1, 0), b = −(3 + 1)/2 × 2/gap = −2');
  await expect(page.getByTestId('sv-line').nth(6)).toHaveText('New point (2.5, 4): w·x + b = 0.5, so class +1, 0.5 from the boundary (inside the margin)');
  await expect(page.getByTestId('sv-table')).toContainText('yes');
  await both(page, '/lab/svm textbook', findings);

  // A new −1 point near the street moves the line and changes the new point's class.
  await page.getByTestId('sv-neg').fill('1, 0; 0, 1; 0, −1; −1, 0; 2, 2');
  await expect(page.getByTestId('sv-answer')).toHaveText('Maximum-margin line 1.333x − 0.6667y − 2.333 = 0, margin width 1.342, with 3 support vectors: +(3, 1), −(1, 0), −(2, 2).');
  await expect(page.getByTestId('sv-line').nth(6)).toHaveText('New point (2.5, 4): w·x + b = −1.667, so class −1, 1.118 from the boundary');

  await page.getByTestId('sv-example-1').click();
  await expect(page.getByTestId('sv-answer')).toHaveText('Maximum-margin line 0.3333x + 0.3333y − 1.667 = 0, margin width 4.243, with 4 support vectors: +(4, 4), −(1, 1), −(2, 0), −(0, 2).');
  await page.getByTestId('sv-example-2').click();
  await expect(page.getByTestId('sv-line').nth(6)).toHaveText('New point (7, 3): w·x + b = −1, so class −1, 1.414 from the boundary');
  await both(page, '/lab/svm tilted', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('sv-pos').fill('2, 3; 3, 5; 4, 4; 6, 1');
  await expect(page.getByTestId('sv-error')).toHaveText('No straight line separates the two classes, so a hard-margin SVM has no answer. Move a point (a soft margin or a kernel would be needed). Showing the last answer that worked.');
  await expect(page.getByTestId('sv-answer')).toContainText('−0.5x + 0.5y + 1 = 0');
  await page.getByTestId('sv-pos').fill('2, 3; 3, 5; 4, 4');
  await expect(page.getByTestId('sv-error')).toHaveCount(0);
  await page.getByTestId('sv-test').fill('7');
  await expect(page.getByTestId('sv-error')).toHaveText('Type the new point as two numbers, x, y, or leave it empty. Showing the last answer that worked.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=svm&seed=7');
  const set = practiceSet(7, 5, ['svm']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Support vector machine');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
