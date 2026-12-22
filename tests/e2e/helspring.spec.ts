import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The helical spring lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Helical spring lab: Wahl factor, stress, deflection, overload, index warnings, buckling, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('wahl');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 518');
  await page.getByTestId('lab-helical').click();
  await expect(page).toHaveURL(/\/lab\/helspring$/);

  await expect(page.getByTestId('hs-answer')).toHaveText('C = 36/6 = 6, Wahl factor K = 1.252. τ = K × 8WD/(πd³) = 1.252 × 212.2 = 265.8 MPa, within the allowable 420 MPa (factor of safety 1.58). Deflection δ = 8WD³n/(Gd⁴) = 18 mm, stiffness k = 27.78 N/mm, energy stored 4.5 J. With squared and ground ends: 12 coils in all, solid length 72 mm, free length 92.7 mm, pitch 8.427 mm.');
  await expect(page.getByTestId('hs-working')).toContainText('1.083');
  await expect(page.getByTestId('hs-buckle')).toHaveText('Free length / D = 2.575 is 4 or less, so buckling is not usually a concern.');
  await both(page, '/lab/helspring textbook', findings);

  await page.getByTestId('hs-example-1').click();
  await expect(page.getByTestId('hs-answer')).toHaveText('C = 60/10 = 6, Wahl factor K = 1.252. τ = K × 8WD/(πd³) = 1.252 × 305.6 = 382.7 MPa, within the allowable 500 MPa (factor of safety 1.306). Deflection δ = 8WD³n/(Gd⁴) = 34.56 mm, stiffness k = 57.87 N/mm, energy stored 34.56 J. With squared and ground ends: 10 coils in all, solid length 100 mm, free length 139.7 mm, pitch 15.53 mm.');
  await expect(page.getByTestId('hs-working')).toContainText('2613');
  await page.getByTestId('hs-example-2').click();
  await expect(page.getByTestId('hs-answer')).toContainText('Wahl factor K = 1.145');
  await expect(page.getByTestId('hs-answer')).toContainText('Deflection δ = 8WD³n/(Gd⁴) = 45 mm, stiffness k = 3.333 N/mm');
  await page.getByTestId('hs-example-3').click();
  await expect(page.getByTestId('hs-answer')).toContainText('782.1 MPa, above the allowable 420 MPa, so the spring would fail: it can carry at most 1611 N.');
  await both(page, '/lab/helspring overloaded', findings);
  await page.getByTestId('hs-example-4').click();
  await expect(page.getByTestId('hs-answer')).toContainText('An index below 4 is hard to coil and has high curvature stress.');

  // A slender spring with a large index.
  await page.getByTestId('hs-d').fill('2');
  await page.getByTestId('hs-coil').fill('30');
  await page.getByTestId('hs-n').fill('20');
  await page.getByTestId('hs-w').fill('20');
  await page.getByTestId('hs-tau').fill('400');
  await expect(page.getByTestId('hs-answer')).toContainText('An index above 12 makes a floppy spring that tangles and buckles easily.');
  await expect(page.getByTestId('hs-buckle')).toHaveText('Free length / D = 4.054 is above 4: this spring may buckle sideways unless it is guided by a rod or a tube.');

  // Mistakes keep the last answer.
  await page.getByTestId('hs-coil').fill('3');
  await expect(page.getByTestId('hs-error')).toHaveText('The mean coil diameter must be at least twice the wire diameter (spring index D/d of 2 or more). Showing the last answer that worked.');
  await expect(page.getByTestId('hs-answer')).toContainText('C = 30/2 = 15');
  await page.getByTestId('hs-example-0').click();
  await page.getByTestId('hs-w').fill('600');
  await expect(page.getByTestId('hs-error')).toHaveCount(0);
  await expect(page.getByTestId('hs-answer')).toHaveText('C = 36/6 = 6, Wahl factor K = 1.252. τ = K × 8WD/(πd³) = 1.252 × 254.6 = 318.9 MPa, within the allowable 420 MPa (factor of safety 1.317). Deflection δ = 8WD³n/(Gd⁴) = 21.6 mm, stiffness k = 27.78 N/mm, energy stored 6.48 J. With squared and ground ends: 12 coils in all, solid length 72 mm, free length 96.84 mm, pitch 8.804 mm.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=helspring&seed=7');
  const set = practiceSet(7, 5, ['helspring']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Helical spring');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
