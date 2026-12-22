import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Kalman filter lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Kalman filter lab: gains step by step, steady state, a confident wrong guess, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('kalman gain');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 549');
  await page.getByTestId('lab-kalman').click();
  await expect(page).toHaveURL(/\/lab\/kalman$/);

  await expect(page.getByTestId('kf-answer')).toHaveText('After 8 measurements the estimate is 23.92 with variance 0.4975 (σ = 0.7053); the last gain was 0.1244, falling towards 0 because Q = 0.');
  await expect(page.getByTestId('kf-mean')).toHaveText('The plain average of the measurements is 23.94.');
  await expect(page.getByTestId('kf-steps')).toContainText('k = 1: z = 24.1; P⁻ = 100, K = 0.9615; x = 20 + 0.9615 × (4.1) = 23.94; P = 3.846.');
  await both(page, '/lab/kalman thermometer', findings);

  await page.getByTestId('kf-example-1').click();
  await expect(page.getByTestId('kf-answer')).toHaveText('After 10 measurements the estimate is 58.62 with variance 2.546 (σ = 1.596); the last gain was 0.2829 and the gain settles at 0.2824.');
  await expect(page.getByTestId('kf-mean')).toHaveText('The plain average of the measurements is 56.4. In the steady state the variance after each update is 2.541.');
  await expect(page.getByTestId('kf-steps')).toContainText('k = 1: z = 51; P⁻ = 11, K = 0.55; x = 50 + 0.55 × (1) = 50.55; P = 4.95.');
  await both(page, '/lab/kalman drift', findings);

  await page.getByTestId('kf-example-2').click();
  await expect(page.getByTestId('kf-answer')).toHaveText('After 8 measurements the estimate is 6.667 with variance 0.1667 (σ = 0.4082); the last gain was 0.08333, falling towards 0 because Q = 0.');

  await page.getByTestId('kf-example-3').click();
  await expect(page.getByTestId('kf-answer')).toHaveText('After 2 measurements the estimate is 2 with variance 0.3333 (σ = 0.5774); the last gain was 0.3333, falling towards 0 because Q = 0.');

  // Mistakes keep the last answer.
  await page.getByTestId('kf-example-0').click();
  await page.getByTestId('kf-r').fill('0');
  await expect(page.getByTestId('kf-error')).toHaveText('The measurement noise R must be a number above 0. Showing the last answer that worked.');
  await expect(page.getByTestId('kf-answer')).toContainText('the estimate is 23.92');
  await page.getByTestId('kf-r').fill('4');
  await page.getByTestId('kf-z').fill('24.1 22.6 25.3 23.4 24.8 23.0 24.4 23.9 30');
  await expect(page.getByTestId('kf-error')).toHaveCount(0);
  await expect(page.getByTestId('kf-answer')).toHaveText('After 9 measurements the estimate is 24.59 with variance 0.4425 (σ = 0.6652); the last gain was 0.1106, falling towards 0 because Q = 0.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=kalman&seed=7');
  const set = practiceSet(7, 5, ['kalman']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Kalman filter');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
