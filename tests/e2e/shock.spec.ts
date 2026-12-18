import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The normal shock lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Normal shock lab: ratios, absolute states, strong and weak shocks, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('shock');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 391');
  await page.getByTestId('lab-normal').click();
  await expect(page).toHaveURL(/\/lab\/shock$/);

  await expect(page.getByTestId('shk-answer')).toHaveText('M1 = 2 drops to M2 = 0.5774: pressure ×4.5, density ×2.667, temperature ×1.687, and 27.91% of the stagnation pressure is lost (p02/p01 = 0.7209).');
  await expect(page.getByTestId('shk-working')).toContainText('Entropy rises by Δs = −R ln(p02/p01) = 93.93 J/kg·K, while T0 stays at 540 K.');
  await expect(page.getByTestId('shk-table')).toContainText('694.4');
  await expect(page.getByTestId('shk-table')).toContainText('260.4');
  await expect(page.getByTestId('shk-table')).toContainText('782.4');
  await both(page, '/lab/shock Mach 2', findings);

  await page.getByTestId('shk-example-2').click();
  await expect(page.getByTestId('shk-answer')).toHaveText('M1 = 5 drops to M2 = 0.4152: pressure ×29, density ×5, temperature ×5.8, and 93.83% of the stagnation pressure is lost (p02/p01 = 0.06172).');
  await page.getByTestId('shk-example-3').click();
  await expect(page.getByTestId('shk-answer')).toHaveText('M1 = 3 drops to M2 = 0.5227: pressure ×11.01, density ×2.993, temperature ×3.678, and 57.17% of the stagnation pressure is lost (p02/p01 = 0.4283).');
  await both(page, '/lab/shock helium', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('shk-m1').fill('0.8');
  await expect(page.getByTestId('shk-error')).toContainText('A normal shock needs supersonic flow ahead of it: M1 must be above 1.');
  await expect(page.getByTestId('shk-answer')).toContainText('M1 = 3 drops to M2 = 0.5227');
  await page.getByTestId('shk-example-0').click();
  await page.getByTestId('shk-m1').fill('2.5');
  await expect(page.getByTestId('shk-error')).toHaveCount(0);
  await expect(page.getByTestId('shk-answer')).toHaveText('M1 = 2.5 drops to M2 = 0.513: pressure ×7.125, density ×3.333, temperature ×2.137, and 50.1% of the stagnation pressure is lost (p02/p01 = 0.499).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=shock&seed=7');
  const set = practiceSet(7, 5, ['shock']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Normal shock relations');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
