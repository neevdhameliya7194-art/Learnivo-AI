import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The strain rosette lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Strain rosette lab: rectangular and delta rosettes, principal strains and stresses, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('rosette');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 579');
  await page.getByTestId('lab-rosette').click();
  await expect(page).toHaveURL(/\/lab\/rosette$/);

  // The textbook rectangular rosette: 60, 135, 264 µε on steel.
  await expect(page.getByTestId('sr-answer')).toHaveText('ε1 = 267.5 µε at −82.59° from gauge a and ε2 = 56.49 µε, so σ1 = 62.52 MPa and σ2 = 30.05 MPa.');
  await expect(page.getByTestId('sr-line').nth(1)).toHaveText('γxy = 2εb − εa − εc = 2 × 135 − 60 − 264 = −54 µε');
  await expect(page.getByTestId('sr-line').nth(4)).toHaveText('tan 2θp = γxy/(εx − εy) = −54/(−204), so ε1 acts at θp = −82.59° from gauge a (anticlockwise) and ε2 at 7.413°');
  await expect(page.getByTestId('sr-line').nth(7)).toHaveText('Through the thickness, with σ3 = 0: ε3 = −ν/(1 − ν)(ε1 + ε2) = −138.9 µε');
  await both(page, '/lab/rosette rectangular', findings);

  // A delta rosette.
  await page.getByTestId('sr-example-1').click();
  await expect(page.getByTestId('sr-answer')).toHaveText('ε1 = 1006 µε at 68.77° from gauge a and ε2 = −105.8 µε, so σ1 = 214.1 MPa and σ2 = 43.06 MPa.');
  await expect(page.getByTestId('sr-line').nth(0)).toHaveText('Delta rosette (0°, 60°, 120°): εx = εa = 40 µε, εy = (2εb + 2εc − εa)/3 = (2 × 980 + 2 × 330 − 40)/3 = 860 µε');
  await both(page, '/lab/rosette delta', findings);

  // The same readings read as a delta rosette instead of a rectangular one.
  await page.getByTestId('sr-example-2').click();
  await expect(page.getByTestId('sr-answer')).toHaveText('ε1 = 488.8 µε at 77.49° from gauge a and ε2 = −338.8 µε, so σ1 = 29.62 MPa and σ2 = −13.94 MPa.');
  await expect(page.getByTestId('sr-line').nth(1)).toHaveText('γxy = 2εb − εa − εc = 2 × 250 − (−300) − 450 = 350 µε');
  await page.getByTestId('sr-kind-delta').click();
  await expect(page.getByTestId('sr-answer')).toHaveText('ε1 = 581.8 µε at −82.54° from gauge a and ε2 = −315.1 µε, so σ1 = 37.53 MPa and σ2 = −9.673 MPa.');

  // Pure shear: ε1 at 45°.
  await page.getByTestId('sr-example-3').click();
  await expect(page.getByTestId('sr-answer')).toHaveText('ε1 = 200 µε at 45° from gauge a and ε2 = −200 µε, so σ1 = 30.77 MPa and σ2 = −30.77 MPa.');

  // Mistakes keep the last answer.
  await page.getByTestId('sr-nu').fill('0.5');
  await expect(page.getByTestId('sr-error')).toHaveText("Keep Poisson's ratio ν between 0 and 0.49. Showing the last answer that worked.");
  await expect(page.getByTestId('sr-answer')).toContainText('σ1 = 30.77 MPa');
  await page.getByTestId('sr-nu').fill('0.3');
  await page.getByTestId('sr-b').fill('lots');
  await expect(page.getByTestId('sr-error')).toHaveText('Enter gauge b (µε) as a number. Showing the last answer that worked.');
  await both(page, '/lab/rosette error', findings);
  await page.getByTestId('sr-b').fill('100');
  await expect(page.getByTestId('sr-error')).toHaveCount(0);
  await expect(page.getByTestId('sr-answer')).toHaveText('ε1 = 100 µε at 45° from gauge a and ε2 = −100 µε, so σ1 = 15.38 MPa and σ2 = −15.38 MPa.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=rosette&seed=7');
  const set = practiceSet(7, 5, ['rosette']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Strain rosettes');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
