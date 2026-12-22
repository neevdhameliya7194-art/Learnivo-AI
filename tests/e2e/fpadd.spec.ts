import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The floating-point addition lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Floating-point addition lab: align, add, normalise, round to even, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('sticky');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 2 of 508');
  await page.getByTestId('lab-floating-point').click();
  await expect(page).toHaveURL(/\/lab\/fpadd$/);

  await expect(page.getByTestId('fa-answer')).toHaveText('12.375 + (−3.0625) = 9.3125 in single precision (0x41150000), exact.');
  await expect(page.getByTestId('fa-grs')).toHaveText('Guard, round and sticky bits: 000. No bits were lost.');
  await expect(page.getByTestId('fa-step').first()).toHaveText('1. Align: the exponents are 2^3 and 2^1, so shift the smaller significand right by 2 places.');
  await expect(page.getByTestId('fa-table')).toContainText('1.00101010000000000000000');
  await both(page, '/lab/fpadd exact', findings);

  await page.getByTestId('fa-example-1').click();
  await expect(page.getByTestId('fa-answer')).toHaveText('0.100000001 + 0.200000003 = 0.300000012 in single precision (0x3E99999A), rounded.');
  await expect(page.getByTestId('fa-stored').first()).toHaveText('A cannot be stored exactly in binary: it is kept as 0.100000001.');
  await expect(page.getByTestId('fa-grs')).toHaveText('Guard, round and sticky bits: 110. Bits were lost, so the result was rounded up.');
  await both(page, '/lab/fpadd rounded', findings);

  await page.getByTestId('fa-example-2').click();
  await expect(page.getByTestId('fa-answer')).toHaveText('1.6777216 × 10^7 + 3 = 1.677722 × 10^7 in single precision (0x4B800002), rounded.');
  await expect(page.getByTestId('fa-table')).toContainText('>> 23');
  await expect(page.getByTestId('fa-step').nth(3)).toHaveText('4. Round to nearest even: GRS = 100 is exactly halfway and the last kept bit is 1 (odd), so add 1 to the last kept bit.');

  // Mistakes keep the last answer.
  await page.getByTestId('fa-b').fill('abc');
  await expect(page.getByTestId('fa-error')).toHaveText('"abc" is not a number. Use digits, a point and an optional exponent such as 1.5e3. Showing the last answer that worked.');
  await expect(page.getByTestId('fa-answer')).toContainText('0x4B800002');
  await page.getByTestId('fa-a').fill('4e38');
  await expect(page.getByTestId('fa-error')).toContainText('The first number is too large for single precision');
  await page.getByTestId('fa-a').fill('2.5');
  await page.getByTestId('fa-b').fill('-2.5');
  await expect(page.getByTestId('fa-error')).toHaveCount(0);
  await expect(page.getByTestId('fa-answer')).toHaveText('2.5 + (−2.5) = 0 in single precision (0x00000000), exact.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=fpadd&seed=7');
  const set = practiceSet(7, 5, ['fpadd']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Floating-point addition');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
