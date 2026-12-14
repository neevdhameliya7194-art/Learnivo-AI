import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The hydrostatic force lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Hydrostatic force lab: rectangle, circle, triangle, inclined gate, horizontal plate, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('hydrostatic');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 262');
  await page.getByTestId('lab-hydrostatic').click();
  await expect(page).toHaveURL(/\/lab\/hydrostatic$/);

  await expect(page.getByTestId('hs-answer')).toHaveText('Total force 88.29 kN acting at a depth of 2 m, 0.5 m below the centroid along the plate.');
  await expect(page.getByTestId('hs-line').nth(3)).toHaveText('h_cp = h̄ + I_G sin²θ ÷ (A h̄) = 1.5 + 4.5 ÷ (6 × 1.5) = 2 m');
  await both(page, '/lab/hydrostatic rectangle', findings);

  await page.getByTestId('hs-example-1').click();
  await expect(page.getByTestId('hs-b')).toHaveCount(0);
  await expect(page.getByTestId('hs-answer')).toHaveText('Total force 242.7 kN acting at a depth of 3.661 m, 0.1607 m below the centroid along the plate.');
  await page.getByTestId('hs-example-2').click();
  await expect(page.getByTestId('hs-answer')).toHaveText('Total force 117.7 kN acting at a depth of 2.25 m, 0.25 m below the centroid along the plate.');
  await page.getByTestId('hs-example-3').click();
  await expect(page.getByTestId('hs-answer')).toHaveText('Total force 45.22 kN acting at a depth of 1.805 m, 0.1381 m below the centroid along the plate.');
  await expect(page.getByTestId('hs-line').nth(1)).toHaveText('h̄ = h_top + 1 sin 45° = 1 + 0.7071 = 1.707 m');
  await both(page, '/lab/hydrostatic inclined', findings);
  await page.getByTestId('hs-example-4').click();
  await expect(page.getByTestId('hs-answer')).toHaveText('Total force 78.48 kN acting at the centroid, 2 m deep.');

  // Mistakes keep the last answer.
  await page.getByTestId('hs-top').fill('0');
  await expect(page.getByTestId('hs-error')).toHaveText('A horizontal plate lying on the surface feels no force: give it some depth. Showing the last answer that worked.');
  await expect(page.getByTestId('hs-answer')).toHaveText('Total force 78.48 kN acting at the centroid, 2 m deep.');
  await page.getByTestId('hs-theta').fill('90');
  await expect(page.getByTestId('hs-error')).toHaveCount(0);
  await page.getByTestId('hs-shape-triup').click();
  await expect(page.getByTestId('hs-answer')).toContainText('acting at a depth of 1.5 m');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=hydro&seed=7');
  const set = practiceSet(7, 5, ['hydro']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Hydrostatic force on a plane');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
