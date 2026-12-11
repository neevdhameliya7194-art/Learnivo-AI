import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The venturi meter lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Venturi and orifice meter lab: discharge, oil, inverted manometer, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('venturi');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 130');
  await page.getByTestId('lab-venturi').click();
  await expect(page).toHaveURL(/\/lab\/venturi$/);

  await expect(page.getByTestId('vm-answer')).toHaveText('Discharge 0.0559 m³/s (55.9 L/s) from a head difference of 2.52 m.');
  await expect(page.getByTestId('vm-line').nth(1)).toHaveText('h = x (S_m/S − 1) = 0.2 × (13.6/1 − 1) = 2.52 m of the flowing liquid');
  await expect(page.getByTestId('vm-line').nth(5)).toHaveText('Mean velocity 1.779 m/s in the pipe and 7.117 m/s through the throat');
  await both(page, '/lab/venturi water', findings);

  await page.getByTestId('vm-example-1').click();
  await expect(page.getByTestId('vm-answer')).toHaveText('Discharge 0.1331 m³/s (133.1 L/s) from a head difference of 2.822 m.');
  await page.getByTestId('vm-example-2').click();
  await expect(page.getByTestId('vm-answer')).toHaveText('Discharge 0.02436 m³/s (24.36 L/s) from a head difference of 3.78 m.');
  await expect(page.getByTestId('vm-line').nth(5)).toHaveText('Mean velocity 1.379 m/s in the pipe and 5.514 m/s through the orifice');
  await both(page, '/lab/venturi orifice', findings);
  await page.getByTestId('vm-example-3').click();
  await expect(page.getByTestId('vm-line').nth(1)).toHaveText('Lighter manometer liquid (inverted U-tube): h = x (1 − S_m/S) = 0.25 × (1 − 0.8/1) = 0.05 m of the flowing liquid');

  // Mistakes keep the last answer.
  await page.getByTestId('vm-d2').fill('120');
  await expect(page.getByTestId('vm-error')).toContainText('The throat must be smaller than the pipe.');
  await expect(page.getByTestId('vm-answer')).toContainText('Discharge 0.001948 m³/s');
  await page.getByTestId('vm-d2').fill('50');
  await expect(page.getByTestId('vm-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=venturi&seed=7');
  const set = practiceSet(7, 5, ['venturi']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Venturi and orifice meters');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
