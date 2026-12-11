import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The bending stress lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('bending stress lab: rectangle both ways, round and hollow sections, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('section modulus');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 127');
  await page.getByTestId('lab-bending').click();
  await expect(page).toHaveURL(/\/lab\/flexure$/);

  await expect(page.getByTestId('flex-answer')).toHaveText("σ = 30 MPa (Z = 6.667 × 10^5 mm³)");
  await expect(page.getByTestId('flex-line-i')).toHaveText("Second moment of area about the neutral axis: I = bh³/12 = 100 × 200³/12 = 6.667 × 10^7 mm⁴");
  await expect(page.getByTestId('flex-line-z')).toHaveText("Section modulus: Z = I/y = 6.667 × 10^7/100 = 6.667 × 10^5 mm³");
  await expect(page.getByTestId('flex-line-capacity')).toHaveText("Largest moment the section can carry: M = σ(allowable) × Z = 40 × 6.667 × 10^5 N·mm = 26.67 kN·m");
  await expect(page.getByTestId('flex-line-verdict')).toHaveText("30 MPa is within the allowable 40 MPa, so the section is safe in bending.");
  await both(page, '/lab/flexure rectangle', findings);

  await page.getByTestId('flex-example-1').click();
  await expect(page.getByTestId('flex-answer')).toHaveText("σ = 60 MPa (Z = 3.333 × 10^5 mm³)");
  await expect(page.getByTestId('flex-line-verdict')).toHaveText("60 MPa is more than the allowable 40 MPa, so the section is not safe in bending: use a deeper or larger section.");
  await page.getByTestId('flex-example-2').click();
  await expect(page.getByTestId('flex-answer')).toHaveText("σ = 163 MPa (Z = 12270 mm³)");
  await expect(page.getByTestId('flex-second')).toHaveCount(0);
  await expect(page.getByTestId('flex-line-capacity')).toHaveCount(0);
  await page.getByTestId('flex-example-3').click();
  await expect(page.getByTestId('flex-answer')).toHaveText("σ = 86.26 MPa (Z = 57960 mm³)");
  await expect(page.getByTestId('flex-line-i')).toHaveText("Second moment of area about the neutral axis: I = π(D⁴ − d⁴)/64 = π × (100⁴ − 80⁴)/64 = 2.898 × 10^6 mm⁴");
  await both(page, '/lab/flexure tube', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('flex-second').fill("120");
  await expect(page.getByTestId('flex-error')).toContainText("The inner diameter must be smaller than the outer diameter.");
  await expect(page.getByTestId('flex-answer')).toHaveText("σ = 86.26 MPa (Z = 57960 mm³)");
  await page.getByTestId('flex-second').fill("80");
  await page.getByTestId('flex-moment').fill("abc");
  await expect(page.getByTestId('flex-error')).toContainText("Bending moment: \"abc\" is not a positive number.");
  await page.getByTestId('flex-moment').fill("5");
  await expect(page.getByTestId('flex-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=flexure&seed=7');
  const set = practiceSet(7, 5, ['flexure']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Bending stress');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
