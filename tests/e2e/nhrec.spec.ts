import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The non-homogeneous recurrence lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Non-homogeneous recurrence lab: trial forms, roots, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('forcing');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 278');
  await page.getByTestId('lab-non-homogeneous').click();
  await expect(page).toHaveURL(/\/lab\/nhrec$/);

  // Rosen's example: the particular solution is 49/20 · 7ⁿ.
  await expect(page.getByTestId('nh-rec')).toHaveText('aₙ = 5·aₙ₋₁ − 6·aₙ₋₂ + 7ⁿ');
  await expect(page.getByTestId('nh-answer')).toHaveText('aₙ = 10.8·2ⁿ − 12.25·3ⁿ + 2.45·7ⁿ; a₈ = 14,046,155. Roots 2 and 3.');
  await expect(page.getByTestId('nh-step-1')).toHaveText('1. Homogeneous part: r² − 5r + 6 = 0, roots 2 and 3, so aₙ(h) = A·2ⁿ + B·3ⁿ.');
  await expect(page.getByTestId('nh-step-2')).toHaveText('2. Trial form for f(n) = 7ⁿ: aₙ(p) = P·7ⁿ. No term of f(n) solves the homogeneous recurrence, so the trial form copies the shape of f(n).');
  await expect(page.getByTestId('nh-step-3')).toHaveText('3. Put the trial into the recurrence and match terms: P = 2.45, so aₙ(p) = 2.45·7ⁿ.');
  await expect(page.getByTestId('nh-step-4')).toHaveText('4. From a0 = 1 and a1 = 2: A = 10.8, B = −12.25.');
  await expect(page.getByTestId('nh-table')).toContainText('14,046,155');
  await both(page, '/lab/nhrec distinct roots', findings);

  await page.getByTestId('nh-example-1').click();
  await expect(page.getByTestId('nh-step-2')).toHaveText('2. Trial form for f(n) = 2ⁿ: aₙ(p) = Pn·2ⁿ. 2 is a root, so the 2ⁿ trial is multiplied by n.');
  await expect(page.getByTestId('nh-answer')).toHaveText('aₙ = −2ⁿ + 2·3ⁿ − 2n·2ⁿ; a₈ = 8,770. Roots 2 and 3.');
  await page.getByTestId('nh-example-2').click();
  await expect(page.getByTestId('nh-step-1')).toHaveText('1. Homogeneous part: r² − 6r + 9 = 0, a repeated root 3, so aₙ(h) = A·3ⁿ + Bn·3ⁿ.');
  await expect(page.getByTestId('nh-step-2')).toContainText('aₙ(p) = Pn²·3ⁿ. 3 is a root twice');
  await both(page, '/lab/nhrec repeated root', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('nh-c2').fill('-10');
  await expect(page.getByTestId('nh-error')).toHaveText('The characteristic roots are complex (c1² + 4·c2 < 0). This lab needs real roots; the homogeneous recurrence lab handles complex roots. Showing the last answer that worked.');
  await expect(page.getByTestId('nh-answer')).toContainText('Repeated root 3.');
  await page.getByTestId('nh-c2').fill('-9');
  await page.getByTestId('nh-f').fill('n^3');
  await expect(page.getByTestId('nh-error')).toContainText('The polynomial part of f(n) can go up to n^2.');
  await page.getByTestId('nh-c1').fill('2');
  await page.getByTestId('nh-c2').fill('-1');
  await page.getByTestId('nh-f').fill('1');
  await page.getByTestId('nh-a0').fill('0');
  await page.getByTestId('nh-a1').fill('1');
  await expect(page.getByTestId('nh-error')).toHaveCount(0);
  await expect(page.getByTestId('nh-answer')).toHaveText('aₙ = 0.5n + 0.5n²; a₈ = 36. Repeated root 1.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=nhrec&seed=7');
  const set = practiceSet(7, 5, ['nhrec']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Non-homogeneous recurrence');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
