import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The impact of jets lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('impact of jets lab: fixed plate, moving plates, curved vanes, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('pelton');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 527');
  await page.getByTestId('lab-impact').click();
  await expect(page).toHaveURL(/\/lab\/jet$/);

  await expect(page.getByTestId('jet-answer')).toHaveText('F = 1767 N on the plate');
  await expect(page.getByTestId('jet-step').nth(0)).toHaveText('Jet area a = π/4 × (75/1000)² = 0.004418 m²');
  await expect(page.getByTestId('jet-step').nth(1)).toHaveText('Mass per second ρaV = 1000 × 0.004418 × 20 = 88.36 kg/s');
  await expect(page.getByTestId('jet-u')).toHaveCount(0);
  await expect(page.getByTestId('jet-angle')).toHaveCount(0);
  await both(page, '/lab/jet fixed plate', findings);

  await page.getByTestId('jet-example-1').click();
  await expect(page.getByTestId('jet-answer')).toHaveText('F = 636.2 N, power 5089 W, η = 28.8%');
  await expect(page.getByTestId('jet-step').last()).toHaveText('Most efficient when u = V/3 = 6.667 m/s: η = (8/27)(1 − cos θ) = 29.63%');
  await page.getByTestId('jet-example-2').click();
  await expect(page.getByTestId('jet-answer')).toHaveText('F = 1060 N, power 8482 W, η = 48%');
  await page.getByTestId('jet-u').fill('10');
  await expect(page.getByTestId('jet-answer')).toHaveText('F = 883.6 N, power 8836 W, η = 50%');
  await page.getByTestId('jet-example-3').click();
  await expect(page.getByTestId('jet-answer')).toHaveText('F = 2454 N on the vane');
  await page.getByTestId('jet-example-4').click();
  await expect(page.getByTestId('jet-answer')).toHaveText('F = 12.35 kN, power 247 kW, η = 98.3%');
  await both(page, '/lab/jet wheel', findings);

  // Switching the arrangement keeps the numbers.
  await page.getByTestId('jet-example-1').click();
  await page.getByTestId('jet-shape-curved').click();
  await expect(page.getByTestId('jet-answer')).toHaveText('F = 1272 N, power 10.18 kW, η = 57.6%');

  // Mistakes keep the last answer.
  await page.getByTestId('jet-u').fill('25');
  await expect(page.getByTestId('jet-error')).toHaveText('The plate must move slower than the jet, or the water never catches it. Showing the last answer that worked.');
  await expect(page.getByTestId('jet-answer')).toHaveText('F = 1272 N, power 10.18 kW, η = 57.6%');
  await page.getByTestId('jet-u').fill('8');
  await page.getByTestId('jet-angle').fill('190');
  await expect(page.getByTestId('jet-error')).toContainText('from 1° to 180°');
  await page.getByTestId('jet-angle').fill('180');
  await page.getByTestId('jet-d').fill('0');
  await expect(page.getByTestId('jet-error')).toContainText('Type the jet diameter in mm, a number above 0.');
  await page.getByTestId('jet-d').fill('75');
  await expect(page.getByTestId('jet-error')).toHaveCount(0);
  await expect(page.getByTestId('jet-answer')).toHaveText('F = 1272 N, power 10.18 kW, η = 57.6%');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=jet&seed=7');
  const set = practiceSet(7, 5, ['jet']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Impact of jets');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
