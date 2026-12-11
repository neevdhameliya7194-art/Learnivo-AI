import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The reliability growth lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Musa reliability growth lab: basic and logarithmic models, a met target, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('musa');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 146');
  await page.getByTestId('lab-musa').click();
  await expect(page).toHaveURL(/\/lab\/musa$/);

  const basic = 'Basic model: after 100 failures the intensity is 10 per CPU hour; reaching 5 needs 50 more failures and 6.931 more CPU hours. After 20 CPU hours: 172.9 failures, intensity 2.707.';
  await expect(page.getByTestId('musa-answer')).toHaveText(basic);
  await expect(page.getByTestId('musa-steps')).toContainText('More execution time: Δτ = (ν0/λ0) ln(λP/λF) = 10 × ln(2) = 6.931 CPU hours.');
  await both(page, '/lab/musa basic', findings);

  await page.getByTestId('musa-example-1').click();
  await expect(page.getByTestId('musa-answer')).toHaveText('Logarithmic Poisson model: after 50 failures the intensity is 7.358 per CPU hour; reaching 2 needs 65.13 more failures and 18.2 more CPU hours. After 20 CPU hours: 109.9 failures, intensity 2.222.');
  await expect(page.getByTestId('musa-steps')).toContainText('Δτ = (1/θ)(1/λF − 1/λP) = (1/0.02) × (0.5 − 0.1359) = 18.2 CPU hours.');
  await both(page, '/lab/musa logarithmic', findings);

  await page.getByTestId('musa-example-3').click();
  await expect(page.getByTestId('musa-answer')).toHaveText('Basic model: after 200 failures the intensity is 40 per CPU hour; reaching 1 needs 780 more failures and 73.78 more CPU hours. After 30 CPU hours: 776.9 failures, intensity 11.16.');
  const met = 'Basic model: after 80 failures the intensity is 2 per CPU hour; the target 3 is already met. After 10 CPU hours: 63.21 failures, intensity 3.679.';
  await page.getByTestId('musa-example-2').click();
  await expect(page.getByTestId('musa-answer')).toHaveText(met);
  await expect(page.getByTestId('musa-steps')).toContainText('The target λF = 3 is already met.');

  // Mistakes keep the last answer.
  await page.getByTestId('musa-log').click();
  await expect(page.getByTestId('musa-error')).toContainText('The decay parameter θ must be a positive number per failure, at most 10.');
  await expect(page.getByTestId('musa-answer')).toHaveText(met);
  await page.getByTestId('musa-basic').click();
  await expect(page.getByTestId('musa-error')).toHaveCount(0);
  await page.getByTestId('musa-failures').fill('100');
  await expect(page.getByTestId('musa-error')).toContainText('The failures experienced so far must be fewer than the total expected failures ν0.');
  await expect(page.getByTestId('musa-answer')).toHaveText(met);
  await page.getByTestId('musa-failures').fill('80');
  await page.getByTestId('musa-target').fill('0');
  await expect(page.getByTestId('musa-error')).toContainText('The target failure intensity λF must be a positive number.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=musa&seed=7');
  const set = practiceSet(7, 5, ['musa']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Software reliability growth');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
