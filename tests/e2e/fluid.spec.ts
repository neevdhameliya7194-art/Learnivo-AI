import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The fluid mechanics lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('fluid mechanics lab: pipe flow, Bernoulli, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-tag-thermodynamics-and-fluids').click();
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 34 of 548');
  await page.getByTestId('lab-fluid').click();
  await expect(page).toHaveURL(/\/lab\/fluid$/);

  // Laminar oil flow.
  await expect(page.getByTestId('pipe-re')).toHaveText('Re = 450');
  await expect(page.getByText('Laminar', { exact: true })).toBeVisible();
  await expect(page.getByTestId('pipe-loss')).toHaveText('Head loss = 14.5 m, pressure drop = 128 kPa, f = 0.1422');
  await expect(page.getByTestId('fluid-step')).toHaveCount(5);
  await expect(page.getByTestId('fluid-step').nth(1)).toHaveText('2. Reynolds number Re = ρVD ÷ μ = 900 × 1 × 0.05 ÷ 0.1 = 450: laminar.');
  await both(page, '/lab/fluid laminar', findings);

  // The same pipe with water is turbulent, and the Blasius limits are stated.
  await page.getByTestId('pipe-fluid-water').click();
  await expect(page.getByTestId('pipe-re')).toHaveText('Re = 50000');
  await expect(page.getByText('Turbulent', { exact: true })).toBeVisible();
  await expect(page.getByTestId('pipe-loss')).toHaveText('Head loss = 2.154 m, pressure drop = 21.13 kPa, f = 0.02113');
  await expect(page.getByTestId('fluid-note')).toContainText('Blasius formula for a smooth pipe');

  // Flow given as a discharge.
  await page.getByRole('tab', { name: 'Discharge' }).click();
  await page.getByTestId('pipe-d').fill('100');
  await page.getByTestId('pipe-flow').fill('2');
  await expect(page.getByTestId('pipe-re')).toHaveText('Re = 25460');
  // A mistake keeps the last answer on screen.
  await page.getByTestId('pipe-d').fill('0');
  await expect(page.getByTestId('fluid-error')).toHaveText('The diameter must be more than 0 (and at most 20 m). Showing the last answer that worked.');
  await expect(page.getByTestId('pipe-re')).toHaveText('Re = 25460');

  // Bernoulli with continuity.
  await page.getByRole('tab', { name: 'Bernoulli' }).click();
  await expect(page.getByTestId('bern-p2')).toHaveText('P₂ = 187.8 kPa');
  await expect(page.getByTestId('bern-v')).toHaveText('V₁ = 1.273 m/s, V₂ = 5.093 m/s, total head = 20.47 m');
  await expect(page.getByTestId('fluid-step').nth(2)).toHaveText('3. P₂ = P₁ + ½ρ(V₁² − V₂²) + ρg(z₁ − z₂) = 200 + (−12.16) + (0) = 187.8 kPa.');
  await both(page, '/lab/fluid bernoulli', findings);
  await page.getByTestId('bern-z2').fill('5');
  await expect(page.getByTestId('bern-p2')).toHaveText('P₂ = 138.8 kPa');
  await page.getByTestId('bern-z2').fill('0');
  await page.getByTestId('bern-p1').fill('0');
  await expect(page.getByTestId('bern-p2')).toHaveText('P₂ = −12.16 kPa');
  await expect(page.getByTestId('fluid-note')).toContainText('below the reference');
  // A result no real flow can reach is flagged instead of being shown as an answer to trust.
  await page.getByTestId('bern-d2').fill('20');
  await expect(page.getByTestId('fluid-note')).toContainText('below a perfect vacuum');
  await both(page, '/lab/fluid impossible', findings);
  await page.getByTestId('bern-q').fill('abc');
  await expect(page.getByTestId('fluid-error')).toHaveText('Type every value as a number. Showing the last answer that worked.');

  // Practise: answers with units are accepted.
  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('2 topics chosen.');
  await page.goto('/lab/practice?topic=reynolds,bernoulli&seed=9');
  const set = practiceSet(9, 5, ['reynolds', 'bernoulli']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText(q.name);
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
