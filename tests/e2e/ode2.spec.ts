import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The ODE lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('ODE lab: roots, particular integrals, resonance, initial values, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('complementary function');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 497');
  await page.getByTestId('lab-odes').click();
  await expect(page).toHaveURL(/\/lab\/ode2$/);

  await expect(page.getByTestId('od-answer')).toHaveText('y = 1.667e^(−x) − 0.75e^(−2x) + 0.08333e^(2x). At x = 4, y = 248.4.');
  await expect(page.getByTestId('od-aux')).toHaveText('m² + 3m + 2 = 0. Real and different: m = −1 and −2.');
  await expect(page.getByTestId('od-pi-0')).toHaveText('1/f(D) · e^(2x): put D = 2, f(2) = 12, so 0.08333e^(2x).');
  await expect(page.getByTestId('od-constants')).toHaveText('C₁ = 1.667, C₂ = −0.75');
  await expect(page.getByTestId('od-rk')).toHaveText('Largest gap between the formula and Runge–Kutta: less than one part in a million.');
  await both(page, '/lab/ode2 distinct roots', findings);

  await page.getByTestId('od-example-2').click();
  await expect(page.getByTestId('od-cf')).toHaveText('y_c = e^(−x)(C₁cos(2x) + C₂sin(2x))');
  await expect(page.getByTestId('od-answer')).toHaveText('y = e^(−x)(−2cos(2x) − 1.5sin(2x)) + sin(x) + 2cos(x). At x = 8, y = 0.6991.');
  await page.getByTestId('od-example-3').click();
  await expect(page.getByTestId('od-pi')).toHaveText('y_p = −0.25x·cos(2x)');
  await expect(page.getByTestId('od-answer')).toHaveText('y = 0.125sin(2x) − 0.25x·cos(2x). At x = 10, y = −0.9061.');
  await both(page, '/lab/ode2 resonance', findings);

  await page.getByTestId('od-example-4').click();
  await expect(page.getByTestId('od-answer')).toHaveText('y = C₁ + C₂e^(−x) + 0.3333x³, with the auxiliary roots m = 0 and −1.');
  await expect(page.getByTestId('od-nocurve')).toBeVisible();

  // Mistakes keep the last answer.
  await page.getByTestId('od-f').fill('tan(x)');
  await expect(page.getByTestId('od-error')).toHaveText('"tan(x)" is not a term I know: use numbers, x, x^2, e^(kx), sin(wx) and cos(wx). Showing the last answer that worked.');
  await expect(page.getByTestId('od-answer')).toContainText('0.3333x³');
  await page.getByTestId('od-a').fill('1');
  await page.getByTestId('od-b').fill('2');
  await page.getByTestId('od-c').fill('1');
  await page.getByTestId('od-f').fill('0');
  await page.getByTestId('od-y0').fill('1');
  await page.getByTestId('od-v0').fill('0');
  await expect(page.getByTestId('od-error')).toHaveCount(0);
  await expect(page.getByTestId('od-answer')).toHaveText('y = e^(−x) + x·e^(−x). At x = 3, y = 0.1991.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=ode2&seed=7');
  const set = practiceSet(7, 5, ['ode2']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Second-order linear ODEs');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
