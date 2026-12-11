import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The classification metrics lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('metrics lab: counts, the accuracy trap, labels, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('confusion');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 128');
  await page.getByTestId('lab-classification').click();
  await expect(page).toHaveURL(/\/lab\/metrics$/);

  await expect(page.getByTestId('metrics-answer')).toHaveText('Accuracy 0.7 (70%)');
  await expect(page.getByTestId('metric-precision')).toHaveText('TP ÷ (TP + FP) = 40 ÷ (40 + 10) = 0.8 (80%)');
  await expect(page.getByTestId('metric-recall')).toHaveText('TP ÷ (TP + FN) = 40 ÷ (40 + 20) = 0.6667 (66.67%)');
  await expect(page.getByTestId('metric-specificity')).toHaveText('TN ÷ (TN + FP) = 30 ÷ (30 + 10) = 0.75 (75%)');
  await expect(page.getByTestId('metric-f1')).toHaveText('2 × precision × recall ÷ (precision + recall) = 2 × 40 ÷ (2 × 40 + 10 + 20) = 0.7273 (72.73%)');
  await expect(page.getByTestId('metrics-matrix')).toContainText('TP 40');
  await both(page, '/lab/metrics counts', findings);

  await page.getByTestId('metrics-example-1').click();
  await expect(page.getByTestId('metrics-answer')).toHaveText('Accuracy 0.99 (99%)');
  await expect(page.getByTestId('metrics-note').first()).toHaveText('Accuracy looks high (99%) only because 99% of the examples are negative. Recall shows the model misses most positives.');
  await page.getByTestId('metrics-example-2').click();
  await expect(page.getByTestId('metric-f1')).toContainText('0.8182 (81.82%)');

  // Mistakes keep the last result; a zero denominator is named.
  await page.getByTestId('metrics-fp').fill('-3');
  await expect(page.getByTestId('metrics-error')).toContainText('FP must be a whole number, 0 or more.');
  await expect(page.getByTestId('metrics-answer')).toHaveText('Accuracy 0.96 (96%)');
  await page.getByTestId('metrics-fp').fill('0');
  await page.getByTestId('metrics-tp').fill('0');
  await expect(page.getByTestId('metric-precision')).toContainText('not defined (division by 0)');
  await expect(page.getByTestId('metrics-note').first()).toHaveText('Nothing was predicted positive, so precision has no value.');

  await page.getByTestId('metrics-mode-labels').click();
  await expect(page.getByTestId('metrics-answer')).toHaveText('Accuracy 0.8 (80%)');
  await expect(page.getByTestId('metrics-matrix')).toContainText('Actual 1');
  await both(page, '/lab/metrics labels', findings);
  await page.getByTestId('metrics-labels-1').click();
  await expect(page.getByTestId('metrics-answer')).toHaveText('Accuracy 0.75 (75%)');
  await expect(page.getByTestId('metrics-matrix')).toContainText('Predicted spam');
  await expect(page.getByTestId('metric-recall')).toContainText('2 ÷ (2 + 1) = 0.6667');
  await page.getByTestId('metrics-predicted').fill('spam ham');
  await expect(page.getByTestId('metrics-error')).toContainText('There are 8 actual labels but 2 predicted ones.');
  await expect(page.getByTestId('metrics-answer')).toHaveText('Accuracy 0.75 (75%)');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=confusion&seed=4');
  const set = practiceSet(4, 5, ['confusion']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Precision, recall and F1');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
