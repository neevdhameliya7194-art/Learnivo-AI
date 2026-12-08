import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The cryptography lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('cryptography lab: RSA, Diffie–Hellman, powers, inverses, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('lab-rsa').click();
  await expect(page).toHaveURL(/\/lab\/crypto$/);

  // RSA: the classic 61 × 53 example.
  await expect(page.getByTestId('crypto-answer')).toHaveText('Public key (e, n) = (17, 3233); private key d = 2753; ciphertext C = 2790');
  await expect(page.getByTestId('crypto-step')).toHaveCount(6);
  await expect(page.getByTestId('crypto-step').nth(1)).toHaveText('2. φ(n) = (p − 1)(q − 1) = 60 × 52 = 3120.');
  await expect(page.getByTestId('crypto-step').nth(5)).toContainText('= 65, the message again.');
  await both(page, '/lab/crypto rsa', findings);
  await page.getByTestId('rsa-example-1').click();
  await expect(page.getByTestId('crypto-answer')).toHaveText('Public key (e, n) = (7, 33); private key d = 3; ciphertext C = 29');
  // Mistakes are explained and the last answer stays.
  await page.getByTestId('rsa-p').fill('15');
  await expect(page.getByTestId('crypto-error')).toContainText('p = 15 is not prime: it is 3 × 5.');
  await expect(page.getByTestId('crypto-answer')).toContainText('private key d = 3');
  await page.getByTestId('rsa-p').fill('3');
  await page.getByTestId('rsa-e').fill('5');
  await expect(page.getByTestId('crypto-error')).toContainText('e = 5 shares the factor 5 with φ(n) = 20');

  // Diffie–Hellman.
  await page.getByTestId('crypto-tab-dh').click();
  await expect(page.getByTestId('crypto-answer')).toHaveText('Shared secret key = 2');
  await expect(page.getByTestId('crypto-step').first()).toHaveText('1. Alice sends A = g^a mod p = 5^6 mod 23 = 8.');
  await expect(page.getByTestId('crypto-note').first()).toContainText('g = 5 is a primitive root of 23');
  await page.getByTestId('dh-example-1').click();
  await expect(page.getByTestId('crypto-answer')).toHaveText('Shared secret key = 160');
  await page.getByTestId('dh-example-2').click();
  await expect(page.getByTestId('crypto-note').first()).toContainText('not a primitive root of 7');
  await both(page, '/lab/crypto dh', findings);

  // Square-and-multiply.
  await page.getByTestId('crypto-tab-power').click();
  await expect(page.getByTestId('crypto-answer')).toHaveText('7^13 mod 33 = 13');
  await expect(page.getByTestId('crypto-step')).toHaveCount(5);
  await page.getByTestId('pow-mod').fill('1');
  await expect(page.getByTestId('crypto-error')).toContainText('The modulus must be from 2 to 9000000.');

  // Extended Euclid.
  await page.getByTestId('crypto-tab-inverse').click();
  await expect(page.getByTestId('crypto-answer')).toHaveText('17⁻¹ mod 3120 = 2753');
  await page.getByTestId('inv-a').fill('6');
  await page.getByTestId('inv-m').fill('15');
  await expect(page.getByTestId('crypto-answer')).toHaveText('gcd(6, 15) = 3, so 6 has no inverse mod 15');
  await both(page, '/lab/crypto inverse', findings);

  // Practise.
  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=rsa&seed=4');
  const set = practiceSet(4, 5, ['rsa']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('RSA and Diffie-Hellman');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
