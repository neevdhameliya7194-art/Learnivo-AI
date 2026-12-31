import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// This lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Quadratic residues lab: squares, reciprocity steps, Euler, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('quadratic residues');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 780');
  await page.getByTestId('lab-squares').click();
  await expect(page).toHaveURL(/\/lab\/quadres$/);

  await expect(page.getByTestId('qr-answer')).toHaveText('x² ≡ 3 (mod 11) is solvable: x = 5 or x = 6. The symbol (3/11) is +1.');
  await expect(page.getByTestId('lab-note')).toHaveText('Turn it over: 3 mod 4 = 3 and 11 mod 4 = 3, so the sign changes, because both are 3. Then 11 mod 3 = 2. Now −(2/3).');
  await expect(page.getByTestId('qr-euler')).toHaveText('Euler: 3^5 mod 11 = 1. It agrees with the symbol.');
  await expect(page.getByTestId('qr-residues')).toHaveText('Residues mod 11: 1, 3, 4, 5, 9. That is 5 of 10 numbers.');
  await both(page, '/lab/quadres 3 mod 11', findings);

  await page.getByTestId('qr-example-1').click();
  await expect(page.getByTestId('qr-answer')).toHaveText('x² ≡ 5 (mod 23) has no solution, because the symbol (5/23) is −1.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('(1/3) = 1, with a minus in front, so the symbol is −1.');
  await page.getByTestId('qr-example-3').click();
  await expect(page.getByTestId('qr-large')).toHaveText('The table of squares is drawn up to n = 101.');
  await expect(page.getByTestId('qr-euler')).toHaveText('Euler: 1001^4953 mod 9907 = 9906, which is −1. It agrees with the symbol.');
  await both(page, '/lab/quadres large prime', findings);
  await page.getByTestId('qr-example-4').click();
  await expect(page.getByTestId('qr-answer')).toContainText('15 is not prime, so +1 proves nothing.');
  await page.getByTestId('qr-example-5').click();
  await expect(page.getByTestId('qr-answer')).toContainText('x = 2 or x = 7 or x = 8 or x = 13');
  await both(page, '/lab/quadres composite', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('qr-n').fill('8');
  await expect(page.getByTestId('qr-error')).toHaveText('The modulus n must be an odd number from 3 to 9999. Showing the last answer that worked.');
  await expect(page.getByTestId('qr-answer')).toContainText('(mod 15)');
  await page.getByTestId('qr-n').fill('101');
  await expect(page.getByTestId('qr-error')).toHaveCount(0);
  await expect(page.getByTestId('qr-answer')).toContainText('x² ≡ 4 (mod 101) is solvable: x = 2 or x = 99.');
  await both(page, '/lab/quadres 101 squares', findings);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=quadres&seed=7');
  const set = practiceSet(7, 5, ['quadres']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Quadratic residues');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
