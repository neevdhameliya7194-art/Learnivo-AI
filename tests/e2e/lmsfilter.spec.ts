import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// This lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('LMS filter lab: learning, small and too large steps, a blind input, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('lms');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 826');
  await page.getByTestId('lab-lms').click();
  await expect(page).toHaveURL(/\/lab\/lmsfilter$/);

  await expect(page.getByTestId('lm-answer')).toHaveText('After 30 steps the weights are (0.8, −0.4). The filter has found the unknown system (0.8, −0.4).');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('n = 1: the system gives d = −1.2, the filter gives y = −0.24, so e = −0.96. w0 = 0.24 + 0.3 × −0.96 × −1 = 0.528; w1 = 0 + 0.3 × −0.96 × 1 = −0.288.');
  await expect(page.getByTestId('lm-limit')).toContainText('μ below 2 ÷ 1.143 = 1.75.');
  await expect(page.getByTestId('lm-pass')).toContainText('by 0.064. That is below 1, so the error dies out.');
  await both(page, '/lab/lmsfilter learns', findings);

  await page.getByTestId('lm-example-1').click();
  await expect(page.getByTestId('lm-answer')).toContainText('so the filter is still learning.');
  await page.getByTestId('lm-example-2').click();
  await expect(page.getByTestId('lm-answer')).toHaveText('After 30 steps the weights are (6.49, −1.81); the unknown system is (0.8, −0.4). The step size μ = 1.1 is too large: the filter runs away.');
  await expect(page.getByTestId('lm-pass')).toContainText('by 2.074. That is above 1, so the error grows.');
  await both(page, '/lab/lmsfilter runs away', findings);
  await page.getByTestId('lm-example-3').click();
  await expect(page.getByTestId('lm-answer')).toContainText('(0.28, 0.12). The error is almost zero');
  await page.getByTestId('lm-example-4').click();
  await expect(page.getByTestId('lm-answer')).toContainText('close to the unknown system (1, 0.5, −0.3).');
  await both(page, '/lab/lmsfilter three taps', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('lm-mu').fill('0');
  await expect(page.getByTestId('lm-error')).toHaveText('The step size μ must be above 0 and at most 5. Showing the last answer that worked.');
  await expect(page.getByTestId('lm-answer')).toContainText('(1, 0.5, −0.3)');
  await page.getByTestId('lm-mu').fill('0.1');
  await expect(page.getByTestId('lm-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=lmsfilter&seed=7');
  const set = practiceSet(7, 5, ['lmsfilter']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('LMS adaptive filter');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
