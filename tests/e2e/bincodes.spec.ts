import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The binary codes lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('binary codes lab: Gray, BCD, excess-3, Gray to binary, BCD addition, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('excess-3');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 580');
  await page.getByTestId('lab-bcd').click();
  await expect(page).toHaveURL(/\/lab\/bincodes$/);

  const answer = page.getByTestId('bc-answer');
  await expect(answer).toHaveText('25 = binary 11001, Gray 10101, BCD 0010 0101, excess-3 0101 1000');
  await expect(page.getByTestId('bc-xor').nth(1)).toHaveText('g3 = b4 ⊕ b3 = 1 ⊕ 1 = 0');
  await both(page, '/lab/bincodes decimal', findings);

  await page.getByTestId('bc-example-1').click();
  await expect(answer).toHaveText('2024 = binary 11111101000, Gray 10000011100, BCD 0010 0000 0010 0100, excess-3 0101 0011 0101 0111');
  await expect(page.getByTestId('bc-line').nth(2)).toHaveText('BCD (8421): each decimal digit in 4 bits: 0010 0000 0010 0100 (16 bits against 11 in binary).');

  await page.getByTestId('bc-example-2').click();
  await expect(answer).toHaveText('Gray 1101 = binary 1001 = 9');
  await expect(page.getByTestId('bc-xor').nth(3)).toHaveText('b0 = b1 ⊕ g0 = 0 ⊕ 1 = 1');
  await both(page, '/lab/bincodes gray', findings);

  await page.getByTestId('bc-example-3').click();
  await expect(answer).toHaveText('47 + 38 = 85: BCD 1000 0101 (1 correction)');
  await expect(page.getByTestId('bc-col').nth(0)).toHaveText('Digit 1 from the right: 0111 + 1000 = 1111: 1111 is 15, more than 9, so add 0110 → 0101, carry 1.');
  await page.getByTestId('bc-example-4').click();
  await expect(answer).toHaveText('99 + 99 = 198: BCD 0001 1001 1000 (2 corrections)');
  await expect(page.getByTestId('bc-col').nth(1)).toHaveText('Digit 2 from the right: 1001 + 1001 + 1 = 1 0011: 19 made a carry out of the nibble, so add 0110 → 1001, carry 1.');
  await both(page, '/lab/bincodes bcd addition', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('bc-b').fill('10000');
  await expect(page.getByTestId('bc-error')).toHaveText('The second number must be at most 9999. Showing the last answer that worked.');
  await expect(answer).toHaveText('99 + 99 = 198: BCD 0001 1001 1000 (2 corrections)');
  await page.getByTestId('bc-mode-gray').click();
  await page.getByTestId('bc-a').fill('1021');
  await expect(page.getByTestId('bc-error')).toHaveText('A Gray code uses only the digits 0 and 1. Showing the last answer that worked.');
  await page.getByTestId('bc-a').fill('11111');
  await expect(page.getByTestId('bc-error')).toHaveCount(0);
  await expect(answer).toHaveText('Gray 11111 = binary 10101 = 21');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=bincodes&seed=7');
  const set = practiceSet(7, 5, ['bincodes']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Gray, BCD and excess-3 codes');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
