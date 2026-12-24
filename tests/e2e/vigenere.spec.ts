import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Vigenère lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Vigenère lab: encrypt, decrypt, Caesar as a one-letter key, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('polyalphabetic');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 707');
  await page.getByTestId('lab-vigenère').click();
  await expect(page).toHaveURL(/\/lab\/vigenere$/);

  await expect(page.getByTestId('vg-answer')).toHaveText('Encrypting ATTACKATDAWN with the key LEMON gives LXFOPVEFRNHR.');
  await expect(page.getByTestId('vg-step-1')).toHaveText('2. Write the key LEMON again and again under the message: LEMONLEMONLE. The key letters are the shifts 11, 4, 12, 14, 13.');
  await expect(page.getByTestId('vg-step-2')).toHaveText('3. Encrypt: add each key letter to the letter above it, mod 26. First letter: A (0) + L (11) = 11 → L.');
  await expect(page.getByTestId('vg-table')).toContainText('0.1364');
  await expect(page.getByTestId('vg-table')).toContainText('0.0303');
  await both(page, '/lab/vigenere encrypt', findings);

  await page.getByTestId('vg-example-1').click();
  await expect(page.getByTestId('vg-answer')).toHaveText('Decrypting LXFOPVEFRNHR with the key LEMON gives ATTACKATDAWN.');
  await expect(page.getByTestId('vg-step-2')).toHaveText('3. Decrypt: take each key letter away from the letter above it, mod 26. First letter: L (11) − L (11) = 0 → A.');
  await both(page, '/lab/vigenere decrypt', findings);

  await page.getByTestId('vg-example-2').click();
  await expect(page.getByTestId('vg-answer')).toHaveText('Encrypting HELLOWORLD with the key D gives KHOORZRUOG.');
  await expect(page.getByTestId('vg-step-1')).toContainText('The key letter is the shift 3.');
  await expect(page.getByTestId('vg-step-4')).toHaveText('5. Every letter is shifted by the same 3, so this is a Caesar cipher: each letter always turns into the same letter.');

  await page.getByTestId('vg-example-3').click();
  await expect(page.getByTestId('vg-answer')).toHaveText('Encrypting AAAAAAAAA with the key KEY gives KEYKEYKEY.');
  await expect(page.getByTestId('vg-table')).toContainText('0.25');

  // Mistakes keep the last answer.
  await page.getByTestId('vg-key').fill('K3Y');
  await expect(page.getByTestId('vg-error')).toHaveText('The key may only have the letters A to Z. Showing the last answer that worked.');
  await expect(page.getByTestId('vg-answer')).toContainText('gives KEYKEYKEY.');
  await page.getByTestId('vg-key').fill('KEY');
  await page.getByTestId('vg-text').fill('ROOM 101');
  await expect(page.getByTestId('vg-error')).toContainText('digits and other symbols are not allowed. Showing the last answer that worked.');
  await expect(page.getByTestId('vg-answer')).toContainText('gives KEYKEYKEY.');
  await page.getByTestId('vg-text').fill('network');
  await expect(page.getByTestId('vg-error')).toHaveCount(0);
  await expect(page.getByTestId('vg-answer')).toHaveText('Encrypting NETWORK with the key KEY gives XIRGSPU.');
  await page.getByTestId('vg-text').fill('XIRGSPU');
  await page.getByTestId('vg-mode-decrypt').click();
  await expect(page.getByTestId('vg-answer')).toHaveText('Decrypting XIRGSPU with the key KEY gives NETWORK.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=vigenere&seed=7');
  const set = practiceSet(7, 5, ['vigenere']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Vigenère cipher');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
