import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The axial stress lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('axial stress lab: a rod, a stepped bar, compression past yield, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('elongation');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 131');
  await page.getByTestId('lab-axial').click();
  await expect(page).toHaveURL(/\/lab\/axial$/);

  await expect(page.getByTestId('axial-answer')).toHaveText("δ = 0.3979 mm, highest stress 159.2 MPa");
  await expect(page.getByTestId('axial-total')).toHaveText("The bar gets 0.3979 mm longer.");
  await expect(page.getByTestId('axial-max')).toHaveText("The tensile stress is 159.2 MPa.");
  await expect(page.getByTestId('axial-factor')).toHaveText("Factor of safety = yield strength/highest stress = 250/159.2 = 1.571. The bar stays elastic, so Hooke’s law holds.");
  await expect(page.getByTestId('axial-seg-1-0')).toHaveText("A = πd²/4 = π × 20²/4 = 314.2 mm²");
  await expect(page.getByTestId('axial-seg-1-1')).toHaveText("σ = P/A = 50000 N/314.2 mm² = 159.2 MPa");
  await expect(page.getByTestId('axial-seg-1-3')).toHaveText("δ = εL = 0.0007958 × 500 = 0.3979 mm");
  await both(page, '/lab/axial rod', findings);

  await page.getByTestId('axial-example-1').click();
  await expect(page.getByTestId('axial-answer')).toHaveText("δ = 0.421 mm, highest stress 127.3 MPa");
  await expect(page.getByTestId('axial-total')).toHaveText("Total change of length: δ = 0.08488 + 0.2546 + 0.08149 = 0.421 mm, so the bar gets 0.421 mm longer.");
  await expect(page.getByTestId('axial-max')).toHaveText("The highest stress is 127.3 MPa (tensile) in segment 2, the thinnest one: the force is the same in every segment, so the smallest area carries the most stress.");
  await expect(page.getByTestId('axial-factor')).toHaveCount(0);
  await expect(page.getByTestId('axial-table')).toContainText("127.3");
  await both(page, '/lab/axial stepped bar', findings);

  await page.getByTestId('axial-example-2').click();
  await expect(page.getByTestId('axial-answer')).toHaveText("δ = −0.6821 mm, highest stress 95.49 MPa");
  await expect(page.getByTestId('axial-max')).toHaveText("The stress is 95.49 MPa (compressive) in every segment, because they all have the same diameter.");
  await expect(page.getByTestId('axial-factor')).toHaveText("Factor of safety = yield strength/highest stress = 90/95.49 = 0.9425, which is below 1: the bar yields, so Hooke’s law no longer holds and the changes of length above are not valid.");

  // Mistakes keep the last answer.
  await page.getByTestId('axial-segments').fill("250 40\n250");
  await expect(page.getByTestId('axial-error')).toContainText("Segment 2: type two numbers, the length and the diameter in mm.");
  await expect(page.getByTestId('axial-answer')).toHaveText("δ = −0.6821 mm, highest stress 95.49 MPa");
  await page.getByTestId('axial-segments').fill("500 20");
  await page.getByTestId('axial-force').fill("0");
  await expect(page.getByTestId('axial-error')).toContainText("With no force there is no stress.");
  await page.getByTestId('axial-force').fill("50");
  await page.getByTestId('axial-modulus').fill("200");
  await page.getByTestId('axial-yield').fill("");
  await expect(page.getByTestId('axial-error')).toHaveCount(0);
  await expect(page.getByTestId('axial-answer')).toHaveText("δ = 0.3979 mm, highest stress 159.2 MPa");
  await expect(page.getByTestId('axial-factor')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=axial&seed=7');
  const set = practiceSet(7, 5, ['axial']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Axial stress and elongation');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
