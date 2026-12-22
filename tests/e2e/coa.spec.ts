import { expect, test, type Page } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

// The computer organisation labs are fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test("Booth's multiplication: registers after every step", async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-tag-computer-organisation').click();
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 30 of 486');
  await page.getByTestId('lab-booth').click();
  await expect(page).toHaveURL(/\/lab\/booth$/);

  // 7 × −3 in 4 bits.
  await expect(page.getByTestId('booth-answer')).toHaveText('7 × −3 = −21');
  await expect(page.getByTestId('booth-product')).toHaveText('AQ = 1110 1011');
  await expect(page.getByTestId('booth-setup')).toContainText('M = 0111, −M = 1001');
  await expect(page.getByTestId('booth-setup')).toContainText('4 cycles: 1 addition, 2 subtractions, 4 shifts.');
  await expect(page.getByTestId('booth-step')).toHaveCount(8);
  await expect(page.getByTestId('booth-step').nth(1)).toContainText('Cycle 1. Q₀Q₋₁ = 10: A = A − M');
  await expect(page.getByTestId('booth-step').nth(1)).toContainText('1001 1101 0');
  await expect(page.getByTestId('booth-result')).toHaveText('After 4 cycles the product is in A and Q together: 1110 1011 = −21.');
  await both(page, '/lab/booth', findings);

  // Another example, then typed values with a chosen width.
  await page.getByTestId('booth-example-2').click();
  await expect(page.getByTestId('booth-answer')).toHaveText('−9 × −13 = 117');
  await page.getByTestId('booth-m').fill('3');
  await page.getByTestId('booth-q').fill('7');
  await page.getByTestId('booth-bits').fill('8');
  await expect(page.getByTestId('booth-answer')).toHaveText('3 × 7 = 21');
  await expect(page.getByTestId('booth-product')).toHaveText('AQ = 00000000 00010101');
  await expect(page.getByTestId('booth-step')).toHaveCount(11);

  // Mistakes are explained and the last working stays.
  await page.getByTestId('booth-bits').fill('3');
  await expect(page.getByText("With 3 bits, two's complement holds -4 to 3. Use more bits for 7.")).toBeVisible();
  await expect(page.getByTestId('booth-answer')).toHaveText('3 × 7 = 21');
  await page.getByTestId('booth-bits').fill('4');
  await page.getByTestId('booth-m').fill('-8');
  await expect(page.getByText('The multiplicand -8 cannot be negated in 4 bits (+8 does not fit), so A − M would be wrong. Use 5 bits or more.')).toBeVisible();
  await page.getByTestId('booth-m').fill('seven');
  await expect(page.getByText('Type a whole number, such as 7 or -3.')).toBeVisible();
  await both(page, '/lab/booth error', findings);
  expect(findings).toEqual([]);
});

test('cache mapping: bit fields, an address split and a hit and miss run', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('lab-cache').click();
  await expect(page).toHaveURL(/\/lab\/cache$/);

  // The small cache: 256 B memory, 32 B cache, 8 B blocks, direct mapped.
  await expect(page.getByTestId('cache-kind')).toHaveText('Direct mapped');
  await expect(page.getByTestId('cache-fields')).toHaveText('Tag 3 | Line 2 | Offset 3 bits');
  await expect(page.getByTestId('cache-summary')).toContainText('4 lines in 4 sets. Tag directory = 4 × 3 = 12 bits.');
  await expect(page.getByTestId('cache-split-bits')).toHaveText('001 | 01 | 000');
  await expect(page.getByTestId('cache-split')).toHaveText('Tag 1 (0x1), line 1 (0x1), offset 0. It is in memory block 5.');
  await expect(page.getByTestId('cache-result')).toHaveText('3 hits, 3 misses. Hit ratio = 3/6 = 50.0%.');
  await expect(page.getByTestId('cache-run')).toContainText('Replaces block 1');
  await expect(page.getByTestId('cache-contents')).toHaveCount(4);
  await both(page, '/lab/cache', findings);

  // The textbook 16 MB / 64 KB / 4 B cache in all three mappings.
  await page.getByTestId('cache-example-1').click();
  await expect(page.getByTestId('cache-fields')).toHaveText('Tag 8 | Line 14 | Offset 2 bits');
  await expect(page.getByTestId('cache-split-bits')).toHaveText('00010110 | 00110011100111 | 00');
  await expect(page.getByTestId('cache-split')).toContainText('Tag 22 (0x16), line 3303 (0xCE7), offset 0.');
  await page.getByTestId('cache-ways-2').click();
  await expect(page.getByTestId('cache-kind')).toHaveText('2-way set associative');
  await expect(page.getByTestId('cache-fields')).toHaveText('Tag 9 | Set 13 | Offset 2 bits');
  await page.getByTestId('cache-ways-0').click();
  await expect(page.getByTestId('cache-fields')).toHaveText('Tag 22 | Offset 2 bits');
  await page.getByTestId('cache-refs').fill('0x16339C 0x16339D 0x16339C');
  await expect(page.getByTestId('cache-result')).toHaveText('2 hits, 1 miss. Hit ratio = 2/3 = 66.7%.');

  // A block trace, then two-way with both replacement rules.
  await page.getByTestId('cache-example-2').click();
  await expect(page.getByTestId('cache-result')).toHaveText('3 hits, 5 misses. Hit ratio = 3/8 = 37.5%.');
  await page.getByTestId('cache-example-3').click();
  await expect(page.getByTestId('cache-result')).toContainText('1 hit, 4 misses.');
  await expect(page.getByTestId('cache-run')).toContainText('Replaces block 8 (least recently used)');
  await page.getByText('First in', { exact: true }).click();
  await expect(page.getByTestId('cache-run')).toContainText('Replaces block 0 (first in)');
  await both(page, '/lab/cache 2-way', findings);

  // Mistakes are explained and the last layout stays.
  await page.getByTestId('cache-size').fill('3');
  await expect(page.getByTestId('cache-error')).toContainText('Cache size must be a power of 2, but 3 B is not.');
  await expect(page.getByTestId('cache-kind')).toHaveText('2-way set associative');
  await page.getByTestId('cache-size').fill('lots');
  await expect(page.getByText('Type a size such as 64 KB, 4 GB, 16 or 2^20.')).toBeVisible();
  await page.getByTestId('cache-size').fill('4');
  await page.getByTestId('cache-refs').fill('0, 99');
  await expect(page.getByText('99 is outside main memory (the largest allowed here is 63).')).toBeVisible();
  await page.getByTestId('cache-address').fill('500');
  await expect(page.getByText('This memory has addresses 0 to 63 (0x3F).')).toBeVisible();
  expect(findings).toEqual([]);
});
