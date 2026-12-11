import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The number theory lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('number theory lab: Euclid, Bézout, prime factors, totient, Chinese remainder theorem, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('chinese remainder');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 133');
  await page.getByTestId('lab-primes').click();
  await expect(page).toHaveURL(/\/lab\/numtheory$/);

  await expect(page.getByTestId('nt-gcd')).toHaveText('gcd(252, 198) = 18');
  await expect(page.getByTestId('nt-steps')).toContainText('252 = 1 × 198 + 54');
  await expect(page.getByTestId('nt-steps')).toContainText('36 = 2 × 18 + 0');
  await expect(page.getByTestId('nt-lcm')).toHaveText('lcm = a × b / gcd = 252 × 198 / 18 = 2,772');
  await expect(page.getByTestId('nt-bezout')).toHaveText('Bézout: 252 × 4 + 198 × (-5) = 18');
  await expect(page.getByTestId('nt-coprime')).toHaveText('gcd is not 1, so 252 and 198 are not coprime.');
  await expect(page.getByTestId('nt-factors')).toHaveText('360 = 2^3 × 3^2 × 5');
  await expect(page.getByTestId('nt-divisor-count')).toHaveText('Number of divisors = (3 + 1) × (2 + 1) × (1 + 1) = 24');
  await expect(page.getByTestId('nt-phi')).toHaveText('φ(360) = 360 × (1 − 1/2) × (1 − 1/3) × (1 − 1/5) = 96');
  await expect(page.getByTestId('nt-crt')).toHaveText('x ≡ 23 (mod 105)');
  await expect(page.getByTestId('nt-crt-line')).toHaveCount(6);
  await expect(page.getByTestId('nt-crt-check')).toHaveText('Check: 23 mod 3 = 2; 23 mod 5 = 3; 23 mod 7 = 2');
  await both(page, '/lab/numtheory default', findings);

  await page.getByTestId('nt-pair-2').click();
  await expect(page.getByTestId('nt-gcd')).toHaveText('gcd(17, 5) = 1');
  await expect(page.getByTestId('nt-bezout')).toHaveText('Bézout: 17 × (-2) + 5 × 7 = 1');
  await expect(page.getByTestId('nt-coprime')).toContainText('are coprime');
  await page.getByTestId('nt-number-1').click();
  await expect(page.getByTestId('nt-factors')).toHaveText('97 = 97 (prime)');
  await expect(page.getByTestId('nt-phi')).toHaveText('φ(97) = 97 × (1 − 1/97) = 96');
  await expect(page.getByTestId('nt-divisors')).toHaveText('Divisors: 1, 97');
  await page.getByTestId('nt-system-1').click();
  await expect(page.getByTestId('nt-crt')).toHaveText('x ≡ 29 (mod 36)');
  await both(page, '/lab/numtheory coprime and prime', findings);

  // Mistakes keep the last answers.
  await page.getByTestId('nt-system-2').click();
  await expect(page.getByTestId('nt-crt-error')).toContainText('The moduli 4 and 6 share the factor 2.');
  await expect(page.getByTestId('nt-crt')).toHaveText('x ≡ 29 (mod 36)');
  await page.getByTestId('nt-a').fill('0');
  await expect(page.getByTestId('nt-euclid-error')).toContainText('a must be at least 1.');
  await expect(page.getByTestId('nt-gcd')).toHaveText('gcd(17, 5) = 1');
  await page.getByTestId('nt-a').fill('198');
  await page.getByTestId('nt-b').fill('252');
  await expect(page.getByTestId('nt-euclid-error')).toHaveCount(0);
  await expect(page.getByTestId('nt-bezout')).toHaveText('Bézout: 198 × (-5) + 252 × 4 = 18');
  await page.getByTestId('nt-n').fill('2.5');
  await expect(page.getByTestId('nt-factor-error')).toContainText('n must be a positive whole number, like 252.');
  await expect(page.getByTestId('nt-factors')).toHaveText('97 = 97 (prime)');
  await page.getByTestId('nt-n').fill('1000000000');
  await expect(page.getByTestId('nt-factors')).toHaveText('1,000,000,000 = 2^9 × 5^9');
  await expect(page.getByTestId('nt-divisors')).toHaveCount(0);
  await page.getByTestId('nt-n').fill('1');
  await expect(page.getByTestId('nt-factors')).toHaveText('1 has no prime factors');
  await expect(page.getByTestId('nt-phi')).toHaveText('φ(1) = 1');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('2 topics chosen.');
  for (const [topic, name] of [['gcd', 'GCD and LCM by Euclid'], ['totient', 'Euler totient']] as const) {
    await page.goto(`/lab/practice?topic=${topic}&seed=7`);
    const set = practiceSet(7, 5, [topic]);
    await page.getByTestId('practice-start').click();
    for (const q of set) {
      await expect(page.getByTestId('practice-name')).toHaveText(name);
      await page.getByTestId('practice-answer').fill(q.answer);
      await page.getByTestId('practice-check').click();
      await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
      await page.getByTestId('practice-next').click();
    }
    await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');
  }

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
