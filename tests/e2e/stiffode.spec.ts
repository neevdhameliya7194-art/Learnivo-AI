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

test('Stiff equations lab: four methods, stable steps, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('backward euler');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 698');
  await page.getByTestId('lab-stiff').click();
  await expect(page).toHaveURL(/\/lab\/stiffode$/);

  await expect(page.getByTestId('se-answer')).toHaveText('hλ = 1.5: forward Euler swings around the final value, but settles. Its step must be below 2/λ = 0.04; backward Euler is stable with every step.');
  await expect(page.getByTestId('se-factors')).toContainText('swings, settles');
  await expect(page.getByTestId('se-table')).toContainText('1.125');
  await both(page, '/lab/stiffode swings', findings);

  await page.getByTestId('se-example-1').click();
  await expect(page.getByTestId('se-answer')).toContainText('hλ = 2.2: forward Euler grows without limit.');
  await page.getByTestId('se-example-3').click();
  await expect(page.getByTestId('se-answer')).toContainText('swings for ever and never settles');
  // With a huge step the implicit methods still settle.
  await page.getByTestId('se-example-4').click();
  await expect(page.getByTestId('se-table')).toContainText('−531400');
  await page.getByTestId('se-show-rk4').click();
  await page.getByTestId('se-show-trapezium').click();
  await expect(page.getByRole('img', { name: /Runge–Kutta 4: grows/ })).toBeVisible();
  await both(page, '/lab/stiffode huge step', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('se-h').fill('5');
  await expect(page.getByTestId('se-error')).toHaveText('hλ must be at most 100. Use a smaller step. Showing the last answer that worked.');
  await expect(page.getByTestId('se-answer')).toContainText('hλ = 10:');
  await page.getByTestId('se-h').fill('0.01');
  await expect(page.getByTestId('se-error')).toHaveCount(0);
  await expect(page.getByTestId('se-answer')).toContainText('goes smoothly to the final value');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=stiffode&seed=7');
  const set = practiceSet(7, 5, ['stiffode']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Stiff equations');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
