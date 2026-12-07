import { expect, test, type Page } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

// The digital-logic lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('digital lab: Boolean simplifier with a Karnaugh map', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('lab-boolean').click();
  await expect(page).toHaveURL(/\/lab\/kmap$/);

  // Σm(0,2,5,7,8,10,13,15) → B'D' + BD.
  await expect(page.getByTestId('kmap-sop')).toHaveText("F = B'D' + BD");
  await expect(page.getByTestId('kmap-pos')).toHaveText("F = (B + D')(B' + D)");
  await expect(page.getByTestId('kmap-cost')).toContainText('needs 32 literals written out in full; the simplified form needs 4');
  await expect(page.getByTestId('kmap-group')).toHaveCount(2);
  await expect(page.getByTestId('kmap-group-detail')).toHaveText("B'D': cells 0, 2, 8, 10");
  await expect(page.getByTestId('kmap-cell-10')).toHaveAttribute('aria-label', "Cell 10: 1, in group B'D'. Press to change.");
  await page.getByTestId('kmap-group').nth(1).click();
  await expect(page.getByTestId('kmap-group-detail')).toHaveText('BD: cells 5, 7, 13, 15');
  await expect(page.getByTestId('kmap-row')).toHaveCount(16);
  await both(page, '/lab/kmap', findings);

  // Tapping cells: 0 → 1 → X.
  await page.getByTestId('kmap-cell-1').click();
  await expect(page.getByTestId('kmap-ones')).toHaveValue('0, 1, 2, 5, 7, 8, 10, 13, 15');
  await page.getByTestId('kmap-cell-1').click();
  await expect(page.getByTestId('kmap-dc')).toHaveValue('1');
  await expect(page.getByTestId('kmap-cell-1')).toHaveAttribute('aria-label', /Cell 1: don’t-care/);
  await page.getByTestId('kmap-cell-1').click();
  await expect(page.getByTestId('kmap-dc')).toHaveValue('');

  // Don't-cares typed, and a mistake keeps the last valid answer.
  await page.getByTestId('kmap-ones').fill('Σm(1, 3, 7, 11, 15)');
  await page.getByTestId('kmap-dc').fill('0, 2, 5');
  await expect(page.getByTestId('kmap-sop')).toHaveText("F = A'B' + CD");
  await expect(page.getByTestId('kmap-step').filter({ hasText: 'CD is essential' })).toHaveCount(1);
  await page.getByTestId('kmap-ones').fill('1, 3, 99');
  await expect(page.getByText('99 is too large: with 4 variables the minterms run from 0 to 15.')).toBeVisible();
  await expect(page.getByTestId('kmap-sop')).toHaveText("F = A'B' + CD");
  await page.getByTestId('kmap-ones').fill('0, 1, 2, 5, 6, 7');
  await page.getByTestId('kmap-dc').fill('');
  await page.getByTestId('kmap-vars-3').click();
  await expect(page.getByTestId('kmap-row')).toHaveCount(8);
  await expect(page.getByTestId('kmap-group')).toHaveCount(3);

  // Expressions.
  await page.getByTestId('kmap-mode-expr').click();
  await expect(page.getByTestId('kmap-sop')).toHaveText("F = A'C + AB");
  await page.getByTestId('kmap-expr').fill('(A + B)(A + C)');
  await expect(page.getByTestId('kmap-sop')).toHaveText('F = A + BC');
  await page.getByTestId('kmap-expr').fill("A + A'");
  await expect(page.getByTestId('kmap-sop')).toHaveText('F = 1');
  await page.getByTestId('kmap-expr').fill('(A + B');
  await expect(page.getByText('A closing bracket ")" is missing.')).toBeVisible();
  await page.getByTestId('kmap-expr').fill('A ^ B');
  await expect(page.getByTestId('kmap-sop')).toHaveText("F = A'B + AB'");
  await both(page, '/lab/kmap expression', findings);
  expect(findings).toEqual([]);
});

test('digital lab: base conversion, two’s complement and IEEE 754', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('lab-number').click();
  await expect(page).toHaveURL(/\/lab\/numbers$/);

  await expect(page.getByTestId('num-answer')).toHaveText('11001.011');
  await expect(page.getByTestId('num-value-16')).toHaveText('19.6');
  await expect(page.getByTestId('num-step').first()).toContainText('25 ÷ 2 = 12 remainder 1');
  await page.getByTestId('num-input').fill('0.1');
  await expect(page.getByTestId('num-answer')).toHaveText('0.000110011001…');
  await expect(page.getByText(/means the fraction does not end/)).toBeVisible();
  await page.getByTestId('num-from-16').click();
  await page.getByTestId('num-input').fill('ff');
  await page.getByTestId('num-to-10').click();
  await expect(page.getByTestId('num-answer')).toHaveText('255');
  await page.getByTestId('num-from-2').click();
  await expect(page.getByText('F is not a binary digit. Binary uses 0 to 1.')).toBeVisible();
  await page.getByTestId('num-input').fill('1011.101');
  await expect(page.getByTestId('num-answer')).toHaveText('11.625');
  await both(page, '/lab/numbers', findings);

  await page.getByTestId('num-mode-twos').click();
  await expect(page.getByTestId('twos-bits')).toHaveText('1101 1011');
  await expect(page.getByTestId('twos-hex')).toHaveText('DB');
  await expect(page.getByTestId('num-step').nth(2)).toHaveText('Add 1: 1101 1011.');
  await expect(page.getByTestId('twos-value')).toHaveText('Value: -37');
  await page.getByTestId('twos-input').fill('200');
  await expect(page.getByText('200 does not fit in 8 bits: the range is -128 to 127.')).toBeVisible();
  await page.getByTestId('twos-width-16').click();
  await expect(page.getByTestId('twos-bits')).toHaveText('0000 0000 1100 1000');
  await page.getByTestId('twos-pattern').fill('1000');
  await expect(page.getByTestId('twos-value')).toHaveText('Value: -8');
  await both(page, '/lab/numbers twos', findings);

  await page.getByTestId('num-mode-ieee').click();
  await expect(page.getByTestId('ieee-hex')).toHaveText('0xC0B80000');
  await expect(page.getByTestId('ieee-sign')).toHaveText('1');
  await expect(page.getByTestId('ieee-exponent')).toHaveText('10000001');
  await expect(page.getByTestId('ieee-mantissa')).toHaveText('01110000000000000000000');
  await page.getByTestId('ieee-input').fill('0.1');
  await expect(page.getByTestId('ieee-hex')).toHaveText('0x3DCCCCCD');
  await expect(page.getByTestId('ieee-stored')).toContainText('0.10000000149011612');
  await page.getByTestId('ieee-input').fill('abc');
  await expect(page.getByText('Write a number such as -5.75 or 0.1.')).toBeVisible();
  await page.getByTestId('ieee-input').fill('1');
  await both(page, '/lab/numbers ieee', findings);
  expect(findings).toEqual([]);
});
