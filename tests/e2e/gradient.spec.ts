import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The gradient descent lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('gradient descent lab: three steps, cost form, divergence, fifty steps, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('gradient');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 2 of 149');
  await page.getByTestId('lab-gradient').click();
  await expect(page).toHaveURL(/\/lab\/gradient$/);

  await expect(page.getByTestId('gradient-answer')).toHaveText('After 3 steps: w = 1.5393, b = 0.6458');
  await expect(page.getByTestId('gradient-cost')).toHaveText('Cost went from 9.3333 to 0.1088.');
  await expect(page.getByTestId('gradient-best')).toHaveText('Least-squares line for comparison: w = 2, b = 0, cost 0.');
  await expect(page.getByTestId('gradient-working').nth(0)).toHaveText('∂J/∂w = (1/3) × Σ(ŷ − y)x = (1/3) × −28 = −9.3333');
  await expect(page.getByTestId('gradient-working').nth(2)).toHaveText('w = 0 − 0.1 × (−9.3333) = 0.9333');
  await expect(page.getByTestId('gradient-rows')).toHaveCount(3);
  await both(page, '/lab/gradient three steps', findings);

  await page.getByTestId('gradient-form-mean').click();
  await expect(page.getByTestId('gradient-answer')).toHaveText('After 3 steps: w = 1.7007, b = 0.6862');
  await expect(page.getByTestId('gradient-working').nth(0)).toHaveText('∂J/∂w = (2/3) × Σ(ŷ − y)x = (2/3) × −28 = −18.6667');
  await page.getByTestId('gradient-form-half').click();

  await page.getByTestId('gradient-example-1').click();
  await expect(page.getByTestId('gradient-note').first()).toContainText('the learning rate is too large');
  await both(page, '/lab/gradient diverging', findings);
  await page.getByTestId('gradient-example-2').click();
  await expect(page.getByTestId('gradient-answer')).toHaveText('After 50 steps: w = 2.0459, b = 0.8652');
  await expect(page.getByTestId('gradient-more')).toHaveText('The first 3 steps are shown in full; the table above has all 50.');
  await page.getByTestId('gradient-example-3').click();
  await expect(page.getByTestId('gradient-best')).toHaveText('Least-squares line for comparison: w = 2.05, b = −0.51, cost 0.0427.');

  // Mistakes keep the last result.
  await page.getByTestId('gradient-rate').fill('0');
  await expect(page.getByTestId('gradient-error')).toContainText('The learning rate must be more than 0.');
  await expect(page.getByTestId('gradient-answer')).toHaveText('After 10 steps: w = 1.7951, b = 0.4095');
  await page.getByTestId('gradient-rate').fill('0.05');
  await page.getByTestId('gradient-steps').fill('99');
  await expect(page.getByTestId('gradient-error')).toContainText('Use at most 50 steps.');
  await page.getByTestId('gradient-steps').fill('1');
  await expect(page.getByTestId('gradient-answer')).toHaveText('After 1 step: w = 1.051, b = 0.282');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=gradient&seed=4');
  const set = practiceSet(4, 5, ['gradient']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('One step of gradient descent');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
