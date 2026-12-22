import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The AC bridges lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('AC bridges lab: Maxwell, Hay, Schering and Wien balances, warnings, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('schering');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 489');
  await page.getByTestId('lab-bridges').click();
  await expect(page).toHaveURL(/\/lab\/acbridge$/);

  await expect(page.getByTestId('acb-answer')).toHaveText('At balance the coil has Lx = 250 mH and Rx = 500 Ω, so Q = 3.142 at 1 kHz.');
  await expect(page.getByTestId('acb-line').nth(2)).toHaveText('Imaginary parts: Lx = R2·R3·C4 = 500 × 1000 × 500 nF = 250 mH.');
  await expect(page.getByTestId('acb-line').last()).toHaveText('Check: Z1·Z4 = 500000 ∠ 0° and Z2·Z3 = 500000 ∠ 0°, so the detector reads zero.');
  await expect(page.getByTestId('acb-warning')).toHaveCount(0);
  await both(page, '/lab/acbridge Maxwell', findings);

  await page.getByTestId('acb-example-1').click();
  await expect(page.getByTestId('acb-answer')).toHaveText('At balance the coil has Lx = 99.61 mH and Rx = 39.32 Ω, so Q = 15.92 at 1 kHz.');

  await page.getByTestId('acb-example-2').click();
  await expect(page.getByTestId('acb-answer')).toHaveText('At balance the sample is C1 = 333.3 pF with series loss resistance r1 = 150 kΩ; D = 0.01571 at 50 Hz.');
  await expect(page.getByTestId('acb-line').last()).toHaveText('Check: Z1·Z4 = 9.549 × 10⁹ ∠ −90° and Z2·Z3 = 9.549 × 10⁹ ∠ −90°, so the detector reads zero.');

  await page.getByTestId('acb-example-3').click();
  await expect(page.getByTestId('acb-answer')).toHaveText('The bridge balances at f = 1.592 kHz with R3 = 2 kΩ.');
  await page.getByTestId('acb-C2').fill('20');
  await expect(page.getByTestId('acb-answer')).toHaveText('The bridge balances at f = 1.125 kHz with R3 = 3 kΩ.');
  await both(page, '/lab/acbridge Wien', findings);

  await page.getByTestId('acb-example-4').click();
  await expect(page.getByTestId('acb-answer')).toHaveText('At balance the coil has Lx = 100 mH and Rx = 10 Ω, so Q = 125.7 at 2 kHz.');
  await expect(page.getByTestId('acb-warning')).toHaveText('Q = 125.7 is above 10: a Maxwell bridge would need a very large R4 for such a coil; Hay’s bridge suits high-Q coils.');

  // Mistakes keep the last answer.
  await page.getByTestId('acb-R4').fill('0');
  await expect(page.getByTestId('acb-error')).toHaveText('R4 must be greater than 0. Showing the last answer that worked.');
  await expect(page.getByTestId('acb-answer')).toHaveText('At balance the coil has Lx = 100 mH and Rx = 10 Ω, so Q = 125.7 at 2 kHz.');
  await page.getByTestId('acb-R4').fill('1000');
  await expect(page.getByTestId('acb-error')).toHaveCount(0);
  await expect(page.getByTestId('acb-answer')).toHaveText('At balance the coil has Lx = 100 mH and Rx = 1 kΩ, so Q = 1.257 at 2 kHz.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=acbridge&seed=7');
  const set = practiceSet(7, 5, ['acbridge']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('AC bridges');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
