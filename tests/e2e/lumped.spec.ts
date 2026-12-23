import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The lumped heat capacity lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Lumped heat capacity lab: Biot number, time constant, cooling and heating curves, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('biot');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 567');
  await page.getByTestId('lab-lumped').click();
  await expect(page).toHaveURL(/\/lab\/lumped$/);

  await expect(page.getByTestId('lu-answer')).toHaveText('The sphere is at 128.7 °C after 60 s and reaches 100 °C after 97.13 s (τ = 114.6 s, Bi = 0.0002078).');
  await expect(page.getByTestId('lu-line').nth(2)).toHaveText('Time constant τ = ρ·c·Lc/h = 8933 × 385 × 0.001667 ÷ 50 = 114.6 s');
  await expect(page.getByTestId('lu-line').nth(5)).toHaveText('Heat given up by 60 s: c·|Ti − T| = 27.45 kJ/kg, 40.75% of the most possible');
  await expect(page.getByTestId('lu-fraction')).toHaveText('By 60 s, 40.75% of the starting difference has gone. After τ it is 63.2%, after 3τ 95%, after 5τ 99.3%.');
  await both(page, '/lab/lumped copper', findings);

  // Same ball as a long cylinder: Lc = D/4.
  await page.getByTestId('lu-shape-cylinder').click();
  await expect(page.getByTestId('lu-answer')).toHaveText('The long cylinder is at 148.5 °C after 60 s and reaches 100 °C after 145.7 s (τ = 172 s, Bi = 0.0003117).');

  await page.getByTestId('lu-example-1').click();
  await expect(page.getByTestId('lu-answer')).toHaveText('The long cylinder is at 261.9 °C after 300 s and reaches 250 °C after 258.9 s (τ = 151.9 s, Bi = 0.001688).');
  await expect(page.getByTestId('lu-line').nth(5)).toHaveText('Heat taken in by 300 s: c·|Ti − T| = 213.2 kJ/kg, 86.13% of the most possible');
  await page.getByTestId('lu-example-2').click();
  await expect(page.getByTestId('lu-answer')).toHaveText('Bi = 0.8333 is not below 0.1, so the lumped model is unreliable here. Its rough estimate: the plate is at 323.2 °C after 120 s and reaches 300 °C after 134.9 s (τ = 180.6 s).');
  await expect(page.getByTestId('lu-line').nth(1)).toHaveText('Biot number Bi = h·Lc/k = 500 × 0.025 ÷ 15 = 0.8333 ≥ 0.1, so the inside is not at one temperature');
  await both(page, '/lab/lumped thick plate', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('lu-target').fill('20');
  await expect(page.getByTestId('lu-error')).toHaveText('The target must lie strictly between T∞ and Ti: the body only moves toward the fluid temperature and never quite reaches it. Showing the last answer that worked.');
  await expect(page.getByTestId('lu-answer')).toContainText('the plate is at 323.2 °C after 120 s');
  await page.getByTestId('lu-target').fill('300');
  await expect(page.getByTestId('lu-error')).toHaveCount(0);
  await page.getByTestId('lu-tinf').fill('600');
  await expect(page.getByTestId('lu-error')).toContainText('The body already has the fluid temperature, so nothing changes.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=lumped&seed=7');
  const set = practiceSet(7, 5, ['lumped']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Lumped heat capacity');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
