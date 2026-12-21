import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The boundary layer lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Boundary layer lab: laminar and turbulent plates, drag, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('blasius');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 482');
  await page.getByTestId('lab-flat-plate').click();
  await expect(page).toHaveURL(/\/lab\/blayer$/);

  await expect(page.getByTestId('bl-answer')).toHaveText('Laminar all along (Re_L = 200000): δ = 11.18 mm at the trailing edge and drag 0.01604 N on one side.');
  await expect(page.getByTestId('bl-summary')).toHaveText('C_D = 0.002969; ½ρU² = 5.4 Pa; at the trailing edge δ* = 3.848 mm, θ = 1.485 mm, τ_w = 0.008018 Pa.');
  await expect(page.getByTestId('bl-compare')).toHaveCount(0);
  await expect(page.getByTestId('bl-step').last()).toHaveText('F = C_D × ½ρU² × bL = 0.002969 × 5.4 × 1 = 0.01604 N on one side.');
  await both(page, '/lab/blayer laminar', findings);

  await page.getByTestId('bl-example-1').click();
  await expect(page.getByTestId('bl-answer')).toHaveText('Turbulent from 0.5 m (Re_L = 2 × 10⁶): δ = 40.65 mm at the trailing edge and drag 1.597 N on one side.');
  await expect(page.getByTestId('bl-compare')).toHaveText('Turbulent from the leading edge (a tripped plate) the drag would be 2.032 N.');
  await expect(page.getByTestId('bl-step').nth(3)).toHaveText('C_D = 0.074/Re_L^0.2 − 1742/Re_L = 0.004065 − 0.000871 = 0.003194.');
  await expect(page.getByTestId('bl-table')).toContainText('turbulent');
  await both(page, '/lab/blayer mixed', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('bl-u').fill('20');
  await expect(page.getByTestId('bl-error')).toHaveText('Re_L = 4 × 10⁷ is above 10⁷, beyond these flat-plate formulas. Use a lower speed or a shorter plate. Showing the last answer that worked.');
  await expect(page.getByTestId('bl-answer')).toContainText('Turbulent from 0.5 m');
  await page.getByTestId('bl-u').fill('0.2');
  await expect(page.getByTestId('bl-error')).toHaveCount(0);
  await expect(page.getByTestId('bl-answer')).toHaveText('Laminar all along (Re_L = 400000): δ = 15.81 mm at the trailing edge and drag 0.042 N on one side.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=blayer&seed=7');
  const set = practiceSet(7, 5, ['blayer']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Flat-plate boundary layer');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
