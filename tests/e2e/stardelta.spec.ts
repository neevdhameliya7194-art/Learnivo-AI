import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The star–delta lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('star–delta lab: both conversions, unbalanced and balanced bridges, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('wheatstone');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 297');
  await page.getByTestId('lab-star–delta').click();
  await expect(page).toHaveURL(/\/lab\/stardelta$/);

  const steps = page.getByTestId('sd-step');
  await expect(page.getByTestId('sd-answer')).toHaveText('Star: Ra = 5 Ω, Rb = 3.333 Ω, Rc = 10 Ω');
  await expect(steps.nth(2)).toHaveText('Ra = Rab·Rca/ΣR = 10 × 30/60 = 5 Ω.');
  await both(page, '/lab/stardelta delta', findings);

  await page.getByTestId('sd-example-1').click();
  await expect(page.getByTestId('sd-answer')).toHaveText('Delta: Rab = 17.5 Ω, Rbc = 70 Ω, Rca = 35 Ω');
  await expect(steps.nth(0)).toHaveText('Sum of products: RaRb + RbRc + RcRa = 50 + 200 + 100 = 350 Ω².');
  // The same three numbers read as a delta.
  await page.getByTestId('sd-mode-d2y').click();
  await expect(page.getByTestId('sd-answer')).toHaveText('Star: Ra = 2.857 Ω, Rb = 1.429 Ω, Rc = 5.714 Ω');

  await page.getByTestId('sd-example-2').click();
  await expect(page.getByTestId('sd-answer')).toHaveText('R_AB = 23.94 Ω; I = 0.5012 A, and 0.01412 A flows in R5');
  await expect(steps.nth(1)).toHaveText('Turn the delta A–C–D (R1, R5, R2; sum 80 Ω) into a star: at A 10 × 20/80 = 2.5 Ω, at C 10 × 50/80 = 6.25 Ω, at D 20 × 50/80 = 12.5 Ω.');
  await expect(steps.nth(6)).toHaveText('Back in the real circuit: I1 = (V − V_C)/R1 = 0.3106 A, I2 = 0.1906 A, I3 = 0.2965 A, I4 = 0.2047 A, and I5 = (V_C − V_D)/R5 = 0.01412 A from C to D.');
  await both(page, '/lab/stardelta bridge', findings);

  await page.getByTestId('sd-example-3').click();
  await expect(page.getByTestId('sd-answer')).toHaveText('R_AB = 26.67 Ω; I = 0.3375 A, and 0 A flows in R5 (balanced bridge)');
  await page.getByTestId('sd-example-4').click();
  await expect(page.getByTestId('sd-answer')).toHaveText('R_AB = 2.394 Ω');
  await expect(steps).toHaveCount(4);

  // Mistakes keep the last answer.
  await page.getByTestId('sd-r4').fill('0');
  await expect(page.getByTestId('sd-error')).toHaveText('Type R5 in ohms as a positive number, like 10. Showing the last answer that worked.');
  await expect(page.getByTestId('sd-answer')).toHaveText('R_AB = 2.394 Ω');
  await page.getByTestId('sd-r4').fill('5');
  await page.getByTestId('sd-volts').fill('ten');
  await expect(page.getByTestId('sd-error')).toContainText('Type the supply voltage in volts as a number, like 12 (or leave it empty).');
  await page.getByTestId('sd-volts').fill('10');
  await expect(page.getByTestId('sd-error')).toHaveCount(0);
  await expect(page.getByTestId('sd-answer')).toHaveText('R_AB = 2.394 Ω; I = 4.176 A, and 0.1176 A flows in R5');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=stardelta&seed=7');
  const set = practiceSet(7, 5, ['stardelta']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Star–delta transformation');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
