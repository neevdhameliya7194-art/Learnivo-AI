import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Rabin–Karp lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Rabin–Karp lab: rolling hashes, real and spurious hits, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('rabin karp');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 493');
  await page.getByTestId('lab-rabin–karp').click();
  await expect(page).toHaveURL(/\/lab\/rabinkarp$/);

  await expect(page.getByTestId('rk-answer')).toHaveText('31415 occurs at shift 6. The hash matched at 2 shifts: 1 real match and 1 spurious hit (shift 12).');
  await expect(page.getByTestId('rk-hashes')).toHaveText("Pattern hash p: Horner's rule on 3, 1, 4, 1, 5 in base 10, mod 13 = 7. h = 10^4 mod 13 = 3.");
  await expect(page.getByTestId('rk-cost')).toHaveText('15 window hashes, 6 character comparisons; the naive method makes 21. With hashes that look random, expect about (n − m + 1)/q = 1.154 spurious hits.');
  await expect(page.getByTestId('rk-formula')).toHaveText("Horner's rule on 2, 3, 5, 9, 0, mod 13 = 8");
  await expect(page.getByTestId('lab-note')).toHaveText('Shift 0: window 23590, hash 8 ≠ 7, so no characters are compared.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('rk-formula')).toHaveText('(10 × (8 − 2 × 3) + 2) mod 13 = 22 mod 13 = 9');
  await expect(page.getByTestId('lab-note')).toHaveText('Shift 1: window 35902, hash 9 ≠ 7, so no characters are compared.');
  await expect(page.getByTestId('rk-table')).toContainText('67399');
  await expect(page.getByTestId('rk-table')).toContainText('spurious');
  await both(page, '/lab/rabinkarp digits q = 13', findings);

  await page.getByTestId('rk-example-2').click();
  await expect(page.getByTestId('rk-answer')).toHaveText('abra occurs at shifts 0 and 7. The hash matched at 3 shifts: 2 real matches and 1 spurious hit (shift 6).');
  await expect(page.getByTestId('lab-note')).toHaveText('Shift 0: window abra, hash 0 = 0; all 4 characters agree: a real match.');
  await both(page, '/lab/rabinkarp letters', findings);

  await page.getByTestId('rk-example-3').click();
  await expect(page.getByTestId('rk-answer')).toHaveText('26 occurs at shift 6. The hash matched at 12 shifts: 1 real match and 11 spurious hits (shifts 1, 2, 4, 5, 7, 8, 9, 11, 15, 16 and 17).');
  await expect(page.getByTestId('rk-cost')).toHaveText('19 window hashes, 14 character comparisons; the naive method makes 21. With hashes that look random, expect about (n − m + 1)/q = 6.333 spurious hits.');

  // Mistakes keep the last answer.
  await page.getByTestId('rk-mod').fill('1000');
  await expect(page.getByTestId('rk-error')).toHaveText('Use a modulus q from 2 to 997. Showing the last answer that worked.');
  await expect(page.getByTestId('rk-answer')).toContainText('11 spurious hits');
  await page.getByTestId('rk-mod').fill('12');
  await expect(page.getByTestId('rk-error')).toHaveCount(0);
  await expect(page.getByTestId('rk-answer')).toHaveText('26 occurs at shift 6. The hash matched at 3 shifts: 1 real match and 2 spurious hits (shifts 1 and 17).');
  await expect(page.getByTestId('rk-cost')).toContainText('12 is not prime, so some hashes are more likely than others.');
  await page.getByTestId('rk-coding-letters').click();
  await expect(page.getByTestId('rk-error')).toContainText('"3" in the text is not allowed: use only the letters a to z.');
  await expect(page.getByTestId('rk-answer')).toContainText('2 spurious hits (shifts 1 and 17)');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=rabinkarp&seed=7');
  const set = practiceSet(7, 5, ['rabinkarp']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Rabin–Karp rolling hash');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
