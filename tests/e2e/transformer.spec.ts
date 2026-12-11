import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The transformer lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('transformer lab: efficiency, maximum efficiency, regulation, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('transformer');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 150');
  await page.getByTestId('lab-transformer').click();
  await expect(page).toHaveURL(/\/lab\/transformer$/);

  const steps = page.getByTestId('tx-step');
  await expect(page.getByTestId('tx-answer')).toHaveText('Efficiency 96.62%, regulation 1.84%; maximum efficiency 96.93% at 79.06% load.');
  await expect(steps).toHaveCount(7);
  await expect(steps.nth(0)).toHaveText('Output = x × S × cos φ = 0.5 × 50 kVA × 0.8 = 20 kW.');
  await expect(steps.nth(1)).toHaveText('Copper loss varies as the square of the load: x² × Pcu = 0.5² × 800 = 200 W. Iron loss stays 500 W at any load.');
  await expect(steps.nth(2)).toHaveText('Efficiency η = output/(output + iron + copper) = 20000/(20000 + 500 + 200) = 96.62%.');
  await expect(steps.nth(3)).toHaveText('Efficiency is greatest when copper loss = iron loss: x = √(Pi/Pcu) = √(500/800) = 0.7906, that is 79.06% load or 39.53 kVA.');
  await expect(steps.nth(5)).toHaveText('Percent resistance = Pcu/S × 100 = 800/50000 × 100 = 1.6%.');
  await both(page, '/lab/transformer lagging', findings);

  await page.getByTestId('tx-example-1').click();
  await expect(page.getByTestId('tx-answer')).toHaveText('Efficiency 97.09%, regulation 1.6%; maximum efficiency 97.09% at 93.54% load.');
  await expect(page.getByTestId('tx-pf')).toHaveCount(0);

  await page.getByTestId('tx-example-2').click();
  await expect(page.getByTestId('tx-answer')).toHaveText('Efficiency 96.85%, regulation −1.12%; maximum efficiency 96.93% at 79.06% load.');
  await expect(steps.nth(6)).toHaveText('Regulation ≈ x(%R cos φ − %X sin φ) = 1 × (1.6 × 0.8 − 4 × 0.6) = −1.12%: negative, so the voltage rises on load.');
  await both(page, '/lab/transformer leading', findings);

  await page.getByTestId('tx-example-3').click();
  await expect(page.getByTestId('tx-answer')).toHaveText('Efficiency 97.3%, regulation 1.54%; maximum efficiency 97.83% at 100% load.');
  // Lagging instead of leading changes only the sign of the reactance term.
  await page.getByTestId('tx-example-2').click();
  await page.getByTestId('tx-kind-lagging').click();
  await expect(page.getByTestId('tx-answer')).toHaveText('Efficiency 96.85%, regulation 3.68%; maximum efficiency 96.93% at 79.06% load.');

  // Mistakes keep the last answer.
  await page.getByTestId('tx-pf').fill('1');
  await expect(page.getByTestId('tx-error')).toHaveText('A power factor of 1 is unity: choose "Unity" or type a value below 1, like 0.8. Showing the last answer that worked.');
  await expect(page.getByTestId('tx-answer')).toHaveText('Efficiency 96.85%, regulation 3.68%; maximum efficiency 96.93% at 79.06% load.');
  await page.getByTestId('tx-pf').fill('0.8');
  await expect(page.getByTestId('tx-error')).toHaveCount(0);
  await page.getByTestId('tx-rating').fill('1');
  await expect(page.getByTestId('tx-error')).toContainText('The losses (1300 W) must be smaller than the rating (1000 VA).');
  await page.getByTestId('tx-rating').fill('50');
  await page.getByTestId('tx-load').fill('0');
  await expect(page.getByTestId('tx-error')).toContainText('Type the load as a % of full load as a positive number, like 75.');
  await page.getByTestId('tx-load').fill('100');
  await expect(page.getByTestId('tx-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=transformer&seed=7');
  const set = practiceSet(7, 5, ['transformer']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Transformer efficiency');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
