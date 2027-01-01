import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The simplified DES lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Simplified DES lab: key schedule, rounds, decryption, avalanche, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('feistel');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 827');
  await page.getByTestId('lab-simplified').click();
  await expect(page).toHaveURL(/\/lab\/sdes$/);

  await expect(page.getByTestId('sd-answer')).toHaveText('Plaintext 10010111 with key 1010000010 gives ciphertext 00111000. Round keys: K1 = 10100100, K2 = 01000011.');
  await expect(page.getByTestId('lab-note')).toHaveText('Reorder the key 1010000010 by P10 (3 5 2 7 4 10 1 9 8 6): 1000001100.');
  for (let i = 0; i < 5; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Round 1: 0100 is row 0, column 2 of S0: 11. 1111 is row 3, column 3 of S1: 11. P4 reorders 1111 to 1111.');
  await expect(page.getByTestId('sd-brute')).toContainText('Trying all 1,024 keys finds 8 that turn 10010111 into 00111000.');
  await both(page, '/lab/sdes encrypt', findings);
  await page.getByTestId('sd-example-1').click();
  await expect(page.getByTestId('sd-answer')).toHaveText('Ciphertext 00111000 with key 1010000010 gives plaintext 10010111. Round keys: K1 = 10100100, K2 = 01000011.');
  await both(page, '/lab/sdes decrypt', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('sd-key').fill('10100');
  await expect(page.getByTestId('sd-error')).toContainText('The key needs exactly 10 bits; this one has 5. Showing the last answer that worked.');
  await expect(page.getByTestId('sd-answer')).toContainText('gives plaintext 10010111');
  await page.getByTestId('sd-example-2').click();
  await expect(page.getByTestId('sd-error')).toHaveCount(0);
  await expect(page.getByTestId('sd-answer')).toContainText('gives ciphertext 00010001');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=sdes&seed=7');
  const set = practiceSet(7, 5, ['sdes']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Simplified DES');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
