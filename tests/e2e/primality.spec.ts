import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The primality lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Primality lab: Carmichael numbers, strong liars, primes, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('carmichael');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 562');
  await page.getByTestId('lab-fermat').click();
  await expect(page).toHaveURL(/\/lab\/primality$/);

  await expect(page.getByTestId('pt-answer')).toHaveText('561 = 3 × 11 × 17 is composite. Fermat is fooled for bases 2 and 5, but Miller–Rabin finds witnesses 2 and 5.');
  await expect(page.getByTestId('pt-split')).toHaveText('n − 1 = 560 = 2^4 × 35');
  await expect(page.getByTestId('pt-line-2')).toHaveText('Base 2: Miller–Rabin x0 = 263, x1 = 166, x2 = 67, x3 = 1; no term is 1 at the start or −1 = 560 later, so 2 is a witness: 561 is composite.');
  await expect(page.getByTestId('pt-ladder')).toContainText('359');
  await both(page, '/lab/primality carmichael', findings);

  await page.getByTestId('pt-example-1').click();
  await expect(page.getByTestId('pt-answer')).toHaveText('2047 = 23 × 89 is composite. Fermat is fooled for base 2, but Miller–Rabin finds the witness 3.');
  await expect(page.getByTestId('pt-line-2')).toHaveText('Base 2: Miller–Rabin x0 = 1; x0 = 2^1023 mod 2047 = 1, so 2047 passes.');

  await page.getByTestId('pt-example-2').click();
  await expect(page.getByTestId('pt-answer')).toHaveText('97 is prime, and it passes Fermat and Miller–Rabin for bases 2, 3 and 5, as every prime must.');
  await expect(page.getByTestId('pt-line-2')).toHaveText('Base 2: Miller–Rabin x0 = 8, x1 = 64, x2 = 22, x3 = −1, x4 = 1; x3 = 96 = −1 (mod 97), so 97 passes.');
  await both(page, '/lab/primality prime', findings);

  await page.getByTestId('pt-example-3').click();
  await expect(page.getByTestId('pt-answer')).toHaveText('999999999989 is prime, and it passes Fermat and Miller–Rabin for bases 2, 3, 5 and 7, as every prime must.');

  // Mistakes keep the last answer.
  await page.getByTestId('pt-n').fill('1000');
  await expect(page.getByTestId('pt-error')).toContainText('1000 is even, so it is divisible by 2. The tests are for odd n.');
  await expect(page.getByTestId('pt-answer')).toContainText('999999999989 is prime');
  await page.getByTestId('pt-n').fill('2047');
  await page.getByTestId('pt-bases').fill('2 2');
  await expect(page.getByTestId('pt-error')).toContainText('Base 2 is listed twice.');
  await page.getByTestId('pt-bases').fill('2');
  await expect(page.getByTestId('pt-error')).toHaveCount(0);
  await expect(page.getByTestId('pt-answer')).toHaveText('2047 = 23 × 89 is composite, but it passes both tests for base 2: that base is a strong liar. Try more bases.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=primality&seed=7');
  const set = practiceSet(7, 5, ['primality']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Fermat and Miller–Rabin tests');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
