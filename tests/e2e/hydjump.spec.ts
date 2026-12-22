import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The hydraulic jump lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Hydraulic jump lab: sequent depth, head lost, jump types, no jump, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('froude jump');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 514');
  await page.getByTestId('lab-hydraulic').click();
  await expect(page).toHaveURL(/\/lab\/hydjump$/);

  await expect(page.getByTestId('hj-answer')).toHaveText('q = 2 / 1 = 2 m²/s, V1 = 8 m/s, Fr1 = 5.108 (supercritical), so a jump forms: y2 = 0.25/2 × (√(1 + 8 × 5.108²) − 1) = 1.685 m, where Fr2 = 0.2918. It loses hL = 1.755 m of head (49.97% of E1 = 3.512 m), that is 34.43 kW. It is a steady jump, 1.435 m high and roughly 8.612 m long.');
  await expect(page.getByTestId('hj-type')).toHaveText('Type: a steady jump (Fr1 4.5 to 9: well formed and stable, the best for energy dissipation).');
  await expect(page.getByTestId('hj-working')).toContainText('3.512');
  await both(page, '/lab/hydjump steady', findings);

  await page.getByTestId('hj-example-1').click();
  await expect(page.getByTestId('hj-answer')).toContainText('Fr1 = 4.064 (supercritical)');
  await expect(page.getByTestId('hj-answer')).toContainText('that is 325.9 kW. It is an oscillating jump');
  await page.getByTestId('hj-example-2').click();
  await expect(page.getByTestId('hj-answer')).toHaveText('q = 0.5 / 1 = 0.5 m²/s, V1 = 2.5 m/s, Fr1 = 1.785 (supercritical), so a jump forms: y2 = 0.2/2 × (√(1 + 8 × 1.785²) − 1) = 0.4146 m, where Fr2 = 0.5979. It loses hL = 0.02981 m of head (5.748% of E1 = 0.5186 m), that is 0.1462 kW. It is a weak jump, 0.2146 m high and roughly 1.288 m long.');
  await page.getByTestId('hj-example-3').click();
  await expect(page.getByTestId('hj-type')).toHaveText('Type: an undular jump (Fr1 1 to 1.7: a wavy surface).');
  await page.getByTestId('hj-example-4').click();
  await expect(page.getByTestId('hj-answer')).toHaveText('q = 3 / 2 = 1.5 m²/s, V1 = 1 m/s, Fr1 = 0.2607. The flow is not supercritical (Fr1 ≤ 1; y1 = 1.5 m is not below the critical depth 0.6121 m), so no hydraulic jump forms. A jump needs fast, shallow flow upstream.');
  await expect(page.getByTestId('hj-type')).toHaveText('Type: no jump (Fr1 ≤ 1).');
  await both(page, '/lab/hydjump no jump', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('hj-y1').fill('0');
  await expect(page.getByTestId('hj-error')).toHaveText('The depth before the jump is a number of metres, more than 0 and at most 50. Showing the last answer that worked.');
  await expect(page.getByTestId('hj-answer')).toContainText('no hydraulic jump forms');
  await page.getByTestId('hj-example-0').click();
  await page.getByTestId('hj-y1').fill('0.3');
  await expect(page.getByTestId('hj-error')).toHaveCount(0);
  await expect(page.getByTestId('hj-answer')).toHaveText('q = 2 / 1 = 2 m²/s, V1 = 6.667 m/s, Fr1 = 3.886 (supercritical), so a jump forms: y2 = 0.3/2 × (√(1 + 8 × 3.886²) − 1) = 1.506 m, where Fr2 = 0.3457. It loses hL = 0.9698 m of head (37.8% of E1 = 2.565 m), that is 19.03 kW. It is an oscillating jump, 1.206 m high and roughly 7.233 m long.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=hydjump&seed=7');
  const set = practiceSet(7, 5, ['hydjump']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Hydraulic jump');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
