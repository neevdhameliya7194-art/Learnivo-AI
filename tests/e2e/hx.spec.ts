import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The heat exchanger lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('heat exchanger lab: parallel and counter flow, a temperature cross, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('lmtd');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 134');
  await page.getByTestId('lab-lmtd').click();
  await expect(page).toHaveURL(/\/lab\/hx$/);

  await expect(page.getByTestId('hx-answer')).toHaveText('LMTD = 64.92 °C, area = 1.54 m²');
  await expect(page.getByTestId('hx-line-dt1')).toHaveText('Inlet end (both fluids enter): ΔT₁ = T(hot in) − T(cold in) = 150 − 30 = 120 °C');
  await expect(page.getByTestId('hx-line-lmtd')).toHaveText('Log mean temperature difference: LMTD = (ΔT₁ − ΔT₂)/ln(ΔT₁/ΔT₂) = (120 − 30)/ln(120/30) = 64.92 °C');
  await expect(page.getByTestId('hx-line-area')).toHaveText('Area needed: A = Q/(U × LMTD) = 50000 W/(500 × 64.92) = 1.54 m²');
  await expect(page.getByTestId('hx-line-other')).toHaveText('Counter flow with the same temperatures would have LMTD = 73.99 °C and need 1.352 m², 12.26% less area.');
  await both(page, '/lab/hx parallel', findings);

  // Switching the arrangement alone gives the counter-flow answer.
  await page.getByTestId('hx-flow-counter').click();
  await expect(page.getByTestId('hx-answer')).toHaveText('LMTD = 73.99 °C, area = 1.352 m²');
  await expect(page.getByTestId('hx-line-dt2')).toHaveText('Hot-outlet end (the cold fluid enters here): ΔT₂ = T(hot out) − T(cold in) = 90 − 30 = 60 °C');
  await page.getByTestId('hx-example-2').click();
  await expect(page.getByTestId('hx-answer')).toHaveText('LMTD = 28.85 °C, area = 8.664 m²');
  await expect(page.getByTestId('hx-line-other')).toContainText('Parallel flow could not do this job at all');
  await page.getByTestId('hx-example-3').click();
  await expect(page.getByTestId('hx-answer')).toHaveText('LMTD = 40 °C, area = 3 m²');
  await expect(page.getByTestId('hx-line-lmtd')).toHaveText('ΔT₁ = ΔT₂, so the temperature difference is the same all along the exchanger: LMTD = 40 °C');
  await both(page, '/lab/hx counter', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('hx-flow-parallel').click();
  await expect(page.getByTestId('hx-error')).toContainText('In parallel flow the cold fluid always leaves cooler than the hot fluid leaves.');
  await expect(page.getByTestId('hx-answer')).toHaveText('LMTD = 40 °C, area = 3 m²');
  await page.getByTestId('hx-flow-counter').click();
  await expect(page.getByTestId('hx-error')).toHaveCount(0);
  await page.getByTestId('hx-duty').fill('abc');
  await expect(page.getByTestId('hx-error')).toContainText('Heat duty: "abc" is not a positive number.');
  await page.getByTestId('hx-duty').fill('60');
  await expect(page.getByTestId('hx-answer')).toHaveText('LMTD = 40 °C, area = 6 m²');
  await page.getByTestId('hx-hot-out').fill('120');
  await expect(page.getByTestId('hx-error')).toContainText('The hot fluid must cool down');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=lmtd&seed=7');
  const set = practiceSet(7, 5, ['lmtd']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('LMTD of a heat exchanger');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
