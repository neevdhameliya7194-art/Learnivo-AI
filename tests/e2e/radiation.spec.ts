import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The radiation lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Radiation lab: plates, shields, cylinders, a small body, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('stefan');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 422');
  await page.getByTestId('lab-radiation').click();
  await expect(page).toHaveURL(/\/lab\/radiation$/);

  await expect(page.getByTestId('rd-answer')).toHaveText('Net radiation from 1 to 2: 3625 W/m².');
  await expect(page.getByTestId('rd-line').nth(0)).toHaveText('Eb1 = σT1⁴ = 5.67×10⁻⁸ × 800⁴ = 23220 W/m²; Eb2 = σT2⁴ = 3544 W/m²');
  await expect(page.getByTestId('rd-line').nth(1)).toHaveText('Resistances × A1 for parallel plates: 1/ε1 + 1/ε2 − 1 = 5.429');
  await both(page, '/lab/radiation plates', findings);

  await page.getByTestId('rd-example-1').click();
  await expect(page.getByTestId('rd-answer')).toHaveText('Net radiation from 1 to 2: 805.6 W/m², 22.22% of the 3625 W/m² without shields.');
  await expect(page.getByTestId('rd-line').nth(4)).toHaveText('Shield temperatures (from surface 1): 677.5 K');
  await page.getByTestId('rd-shields').fill('3');
  await expect(page.getByTestId('rd-answer')).toHaveText('Net radiation from 1 to 2: 315.2 W/m², 8.696% of the 3625 W/m² without shields.');
  await expect(page.getByTestId('rd-line').nth(3)).toHaveText('Without shields ΣR = 5.429 and q = 3625 W/m²; 3 shields cut it to 8.696%');
  await expect(page.getByTestId('rd-line').nth(4)).toHaveText('Shield temperatures (from surface 1): 758.9 K, 689.6 K, 589.2 K');
  await both(page, '/lab/radiation shields', findings);

  await page.getByTestId('rd-example-2').click();
  await expect(page.getByTestId('rd-answer')).toHaveText('Net radiation from 1 to 2: 1791 W/m.');
  await page.getByTestId('rd-geo-spheres').click();
  await expect(page.getByTestId('rd-answer')).toHaveText('Net radiation from 1 to 2: 424 W.');
  await expect(page.getByTestId('rd-line').nth(1)).toHaveText('Resistances × A1 for concentric spheres: 1/ε1 + (A1/A2)(1/ε2 − 1) = 2.042, with A1/A2 = (r1/r2)² = 0.25');
  await page.getByTestId('rd-example-3').click();
  await expect(page.getByTestId('rd-answer')).toHaveText('Net radiation from 1 to 2: 29.7 W.');
  await both(page, '/lab/radiation small body', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('rd-e1').fill('1.5');
  await expect(page.getByTestId('rd-error')).toHaveText('Emissivity ε1 must be above 0 and at most 1. Showing the last answer that worked.');
  await expect(page.getByTestId('rd-answer')).toHaveText('Net radiation from 1 to 2: 29.7 W.');
  await page.getByTestId('rd-e1').fill('0.9');
  await expect(page.getByTestId('rd-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=radiation&seed=7');
  const set = practiceSet(7, 5, ['radiation']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Radiation between grey surfaces');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
