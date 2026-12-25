import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The synthetic division lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Synthetic division lab: value, quotient and remainder, roots, decimals, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('horner');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 726');
  await page.getByTestId('lab-synthetic').click();
  await expect(page).toHaveURL(/\/lab\/horner$/);

  await expect(page.getByTestId('hr-poly')).toHaveText('p(x) = 2x³ − 6x² + 2x − 1');
  await expect(page.getByTestId('hr-answer')).toHaveText('p(3) = 5 for p(x) = 2x³ − 6x² + 2x − 1. Dividing by (x − 3) gives the quotient 2x² + 2 and the remainder 5. Horner’s rule used 3 multiplications; building each power separately needs 6.');
  await expect(page.getByTestId('hr-step-0')).toHaveText('Bring down the first coefficient: 2.');
  await expect(page.getByTestId('hr-step-1')).toHaveText('2 × 3 = 6; −6 + 6 = 0.');
  await expect(page.getByTestId('hr-step-2')).toHaveText('0 × 3 = 0; 2 + 0 = 2.');
  await expect(page.getByTestId('hr-step-3')).toHaveText('2 × 3 = 6; −1 + 6 = 5.');
  await expect(page.getByTestId('hr-step-4')).toHaveText('The last number, 5, is p(3) and the remainder; the numbers before it are the quotient 2x² + 2.');
  await both(page, '/lab/horner value', findings);

  await page.getByTestId('hr-example-1').click();
  await expect(page.getByTestId('hr-answer')).toHaveText('p(2) = 0 for p(x) = x³ − 6x² + 11x − 6, so 2 is a root and (x − 2) is a factor: the quotient is x² − 4x + 3 with no remainder. Horner’s rule used 3 multiplications; building each power separately needs 6.');
  await expect(page.getByTestId('hr-step-2')).toHaveText('−4 × 2 = −8; 11 + (−8) = 3.');
  await both(page, '/lab/horner root', findings);

  await page.getByTestId('hr-example-2').click();
  await expect(page.getByTestId('hr-poly')).toHaveText('p(x) = x⁴ − 1');
  await expect(page.getByTestId('hr-answer')).toHaveText('p(−1) = 0 for p(x) = x⁴ − 1, so −1 is a root and (x + 1) is a factor: the quotient is x³ − x² + x − 1 with no remainder. Horner’s rule used 4 multiplications; building each power separately needs 10.');
  await expect(page.getByTestId('hr-step-1')).toHaveText('1 × (−1) = −1; 0 + (−1) = −1.');

  await page.getByTestId('hr-example-3').click();
  await expect(page.getByTestId('hr-answer')).toHaveText('p(0.5) = 5.25 for p(x) = 4x⁵ − 3x³ + 2x² + 5. Dividing by (x − 0.5) gives the quotient 4x⁴ + 2x³ − 2x² + x + 0.5 and the remainder 5.25. Horner’s rule used 5 multiplications; building each power separately needs 15.');
  await both(page, '/lab/horner decimal', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('hr-example-0').click();
  await page.getByTestId('hr-coefficients').fill('2 -6 2x -1');
  await expect(page.getByTestId('hr-error')).toHaveText('"2x" is not a number. Use coefficients such as 2, −6 or 0.5. Showing the last answer that worked.');
  await expect(page.getByTestId('hr-answer')).toContainText('p(3) = 5 for p(x) = 2x³ − 6x² + 2x − 1.');
  await page.getByTestId('hr-coefficients').fill('5');
  await expect(page.getByTestId('hr-error')).toHaveText('Type 2 to 6 coefficients from the highest power down to the constant, such as 2 −6 2 −1. Type 0 for a missing power. Showing the last answer that worked.');
  await page.getByTestId('hr-coefficients').fill('0 4 1');
  await expect(page.getByTestId('hr-error')).toHaveText('The first coefficient belongs to the highest power, so it cannot be 0. Showing the last answer that worked.');
  await page.getByTestId('hr-coefficients').fill('1 200 3');
  await expect(page.getByTestId('hr-error')).toHaveText('Keep every coefficient between −99 and 99. Showing the last answer that worked.');
  await page.getByTestId('hr-coefficients').fill('3 -2');
  await expect(page.getByTestId('hr-error')).toHaveCount(0);
  await page.getByTestId('hr-x').fill('4');
  await expect(page.getByTestId('hr-answer')).toHaveText('p(4) = 10 for p(x) = 3x − 2. Dividing by (x − 4) gives the quotient 3 and the remainder 10. Horner’s rule used 1 multiplication.');
  await page.getByTestId('hr-x').fill('12');
  await expect(page.getByTestId('hr-error')).toHaveText('Type the value of x as a number between −10 and 10, such as 3 or −0.5. Showing the last answer that worked.');
  await expect(page.getByTestId('hr-answer')).toContainText('p(4) = 10 for p(x) = 3x − 2.');
  await both(page, '/lab/horner with error', findings);
  await page.getByTestId('hr-coefficients').fill('2 3 -4');
  await page.getByTestId('hr-x').fill('0');
  await expect(page.getByTestId('hr-answer')).toHaveText('p(0) = −4 for p(x) = 2x² + 3x − 4. Dividing by x gives the quotient 2x + 3 and the remainder −4. Horner’s rule used 2 multiplications; building each power separately needs 3.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=horner&seed=7');
  const set = practiceSet(7, 5, ['horner']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Synthetic division: Horner’s rule');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
