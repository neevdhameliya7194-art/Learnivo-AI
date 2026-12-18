import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The bit-pair recoding lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Bit-pair recoding lab: groups, digits, partial products, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('radix-4');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 358');
  await page.getByTestId('lab-bit-pair').click();
  await expect(page).toHaveURL(/\/lab\/bitpair$/);

  await expect(page.getByTestId('bp-answer')).toHaveText('13 × −6 = −78. The multiplier recodes to the digits 0, −1, −2 (most significant first): 2 nonzero partial products, against 3 in radix-2 Booth.');
  await expect(page.getByTestId('bp-bitsline')).toContainText('product = 111110110010');
  await expect(page.getByTestId('lab-note')).toHaveText('Digit 0. Bits q1 q0 q₋₁ = 100: digit −2·1 + 0 + 0 = −2, so add −2M = −26.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Digit 1. Bits q3 q2 q1 = 101: digit −2·1 + 0 + 1 = −1, so add −M shifted 2 places left = −52.');
  await expect(page.getByTestId('bp-table')).toContainText('111111100110');
  await expect(page.getByTestId('bp-booth2')).toHaveText('Radix-2 Booth digits (most significant first): 0 0 −1 1 −1 0, 3 nonzero.');
  await both(page, '/lab/bitpair 13 × −6', findings);

  await page.getByTestId('bp-example-1').click();
  await expect(page.getByTestId('bp-answer')).toHaveText('−7 × 85 = −595. The multiplier recodes to the digits 1, 1, 1, 1 (most significant first): 4 nonzero partial products, against 8 in radix-2 Booth.');
  await both(page, '/lab/bitpair alternating', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('bp-bits').fill('7');
  await expect(page.getByTestId('bp-error')).toContainText('Use an even number of bits from 4 to 16.');
  await expect(page.getByTestId('bp-answer')).toContainText('−7 × 85 = −595.');
  await page.getByTestId('bp-bits').fill('8');
  await page.getByTestId('bp-q').fill('-1');
  await expect(page.getByTestId('bp-error')).toHaveCount(0);
  await expect(page.getByTestId('bp-answer')).toHaveText('−7 × −1 = 7. The multiplier recodes to the digits 0, 0, 0, −1 (most significant first): 1 nonzero partial product, against 1 in radix-2 Booth.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=bitpair&seed=7');
  const set = practiceSet(7, 5, ['bitpair']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Bit-pair recoding');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
