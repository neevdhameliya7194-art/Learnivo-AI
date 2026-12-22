import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The riveted joint lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Rivet lab: lap and butt joints, the weakest mode, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('riveted');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 500');
  await page.getByTestId('lab-riveted').click();
  await expect(page).toHaveURL(/\/lab\/rivet$/);

  await expect(page.getByTestId('rv-answer')).toHaveText('Strength 300 kN per pitch (tearing); efficiency 66.67%.');
  await expect(page.getByTestId('rv-line').nth(2)).toHaveText('Shearing of the rivets: Ps = n × 1 × (π/4)d²·τ = 2 × 1 × 490.9 × 320 = 314.2 kN');
  await expect(page.getByTestId('rv-line').nth(6)).toHaveText('Balanced pitch: tearing equals the weaker of shearing and crushing (314.2 kN) when p = d + Pmin/(t·σt) = 25 + 314200 N/(15 × 400) = 77.36 mm; this pitch is smaller, so the plate tears first');
  await both(page, '/lab/rivet lap', findings);

  await page.getByTestId('rv-example-1').click();
  await expect(page.getByTestId('rv-answer')).toHaveText('Strength 18.16 kN per pitch (shearing); efficiency 50.44%.');

  await page.getByTestId('rv-example-2').click();
  await expect(page.getByTestId('rv-answer')).toHaveText('Strength 57.6 kN per pitch (crushing); efficiency 60%.');
  await expect(page.getByTestId('rv-line').nth(0)).toHaveText('One pitch length p = 80 mm of plate t = 12 mm thick holds 2 rivets of diameter d = 20 mm, each in double shear');
  await both(page, '/lab/rivet butt', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('rv-p').fill('15');
  await expect(page.getByTestId('rv-error')).toContainText('The pitch must be larger than the rivet diameter, or the holes would overlap.');
  await expect(page.getByTestId('rv-answer')).toHaveText('Strength 57.6 kN per pitch (crushing); efficiency 60%.');
  await page.getByTestId('rv-p').fill('80');
  await expect(page.getByTestId('rv-error')).toHaveCount(0);
  await page.getByTestId('rv-k').fill('1.5');
  await expect(page.getByTestId('rv-error')).toContainText('Use 1 shear plane');
  await page.getByTestId('rv-k').fill('1');
  await expect(page.getByTestId('rv-error')).toHaveCount(0);
  await expect(page.getByTestId('rv-answer')).toHaveText('Strength 50.27 kN per pitch (shearing); efficiency 52.36%.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=rivet&seed=7');
  const set = practiceSet(7, 5, ['rivet']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Riveted joints');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
