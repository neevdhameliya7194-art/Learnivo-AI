import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Diophantine equations lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Diophantine equations lab: Euclid, general solution, no solution, pack sizes, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('diophantine');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 823');
  await page.getByTestId('lab-diophantine').click();
  await expect(page).toHaveURL(/\/lab\/diophant$/);

  await expect(page.getByTestId('de-answer')).toHaveText('gcd(6, 9) = 3 divides 30, so 6x + 9y = 30 has whole-number solutions. One is x = −10, y = 10; all of them are x = −10 + 3t, y = 10 − 2t for any whole number t. 2 of them have x ≥ 0 and y ≥ 0: (2, 2), (5, 0).');
  await expect(page.getByTestId('de-bezout')).toHaveText('6 × (−1) + 9 × 1 = 3. Multiply by 30 ÷ 3 = 10 to get x = −10, y = 10.');
  await expect(page.getByTestId('de-step')).toHaveText('Each step of t moves x by 3 (b ÷ gcd) and y by −2 (−a ÷ gcd), so a·x + b·y does not change.');
  await expect(page.getByTestId('de-frobenius')).toHaveText('With only 6s and 9s, every total that can be made is a multiple of 3, so there is no largest total that cannot be made.');
  await expect(page.getByTestId('de-table')).toBeVisible();
  await expect(page.getByTestId('de-more')).toHaveCount(0);
  await both(page, '/lab/diophant 6x + 9y = 30', findings);

  // 7 is not a multiple of 2: the line misses every whole-number point.
  await page.getByTestId('de-example-1').click();
  await expect(page.getByTestId('de-answer')).toHaveText('gcd(2, 4) = 2 does not divide 7, so 2x + 4y = 7 has no whole-number solutions: the left side is always a multiple of 2.');
  await expect(page.getByTestId('de-bezout')).toHaveText('2 × 1 + 4 × 0 = 2, and 7 is not a multiple of 2.');
  await expect(page.getByTestId('de-table')).toHaveCount(0);
  await both(page, '/lab/diophant no solution', findings);

  await page.getByTestId('de-example-2').click();
  await expect(page.getByTestId('de-answer')).toContainText('3 of them have x ≥ 0 and y ≥ 0: (6, 10), (13, 5), (20, 0).');
  await expect(page.getByTestId('de-frobenius')).toHaveText('With only 5s and 7s (no negative amounts), the largest total that cannot be made is 5 × 7 − 5 − 7 = 23, and 12 positive totals cannot be made at all.');

  await page.getByTestId('de-example-3').click();
  await expect(page.getByTestId('de-answer')).toHaveText('gcd(17, 5) = 1 divides 4, so 17x − 5y = 4 has whole-number solutions. One is x = −8, y = −28; all of them are x = −8 − 5t, y = −28 − 17t for any whole number t. Infinitely many of them have x ≥ 0 and y ≥ 0, because a and b have opposite signs; the smallest is (2, 6).');
  await expect(page.getByTestId('de-more')).toHaveText('The first 8 of infinitely many.');
  await expect(page.getByTestId('de-frobenius')).toHaveCount(0);
  await both(page, '/lab/diophant opposite signs', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('de-a').fill('0');
  await expect(page.getByTestId('de-error')).toHaveText('a must be a whole number from −10000 to 10000, and not 0. Showing the last answer that worked.');
  await expect(page.getByTestId('de-answer')).toContainText('17x − 5y = 4 has whole-number solutions');
  await page.getByTestId('de-a').fill('3');
  await expect(page.getByTestId('de-error')).toHaveCount(0);
  await expect(page.getByTestId('de-answer')).toHaveText('gcd(3, 5) = 1 divides 4, so 3x − 5y = 4 has whole-number solutions. One is x = 8, y = 4; all of them are x = 8 − 5t, y = 4 − 3t for any whole number t. Infinitely many of them have x ≥ 0 and y ≥ 0, because a and b have opposite signs; the smallest is (3, 1).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=diophant&seed=7');
  const set = practiceSet(7, 5, ['diophant']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Linear Diophantine equations');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
