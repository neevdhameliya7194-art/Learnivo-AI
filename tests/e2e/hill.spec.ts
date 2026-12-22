import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Hill cipher lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Hill cipher lab: encrypt, decrypt, row vectors, padding, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('hill');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 507');
  await page.getByTestId('lab-hill').click();
  await expect(page).toHaveURL(/\/lab\/hill$/);

  await expect(page.getByTestId('hc-answer')).toHaveText('HELP encrypts to HIAT with this 2 × 2 key.');
  await expect(page.getByTestId('hc-line').nth(1)).toHaveText('det K = 9 ≡ 9 (mod 26), and 9⁻¹ ≡ 3 because 9 × 3 = 27 ≡ 1 (mod 26).');
  await expect(page.getByTestId('hc-line').nth(2)).toHaveText('adj K = [5 −3; −2 3], so K⁻¹ = 3 × adj K ≡ [15 17; 20 9] (mod 26).');
  await expect(page.getByTestId('lab-note')).toHaveText('Block 1: HE = (7, 4). K × this column gives (33, 34), and mod 26 that is (7, 8) = HI.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Block 2: LP = (11, 15). K × this column gives (78, 97), and mod 26 that is (0, 19) = AT.');
  await both(page, '/lab/hill HELP', findings);

  await page.getByTestId('hc-order-row').click();
  await expect(page.getByTestId('hc-answer')).toHaveText('HELP encrypts to DPLE with this 2 × 2 key.');

  await page.getByTestId('hc-example-1').click();
  await expect(page.getByTestId('hc-answer')).toHaveText('HIAT decrypts to HELP with K⁻¹ = [15 17; 20 9].');
  await expect(page.getByTestId('lab-note')).toHaveText('Block 1: HI = (7, 8). K⁻¹ × this column gives (241, 212), and mod 26 that is (7, 4) = HE.');

  await page.getByTestId('hc-example-2').click();
  await expect(page.getByTestId('hc-answer')).toHaveText('PAYMOREMONEY encrypts to RRLMWBKASPDH with this 3 × 3 key.');
  await expect(page.getByTestId('hc-line').nth(2)).toHaveText('adj K = [300 −313 267; −357 313 −252; 6 0 −51], so K⁻¹ = 17 × adj K ≡ [4 9 15; 15 17 6; 24 0 17] (mod 26).');

  await page.getByTestId('hc-example-3').click();
  await expect(page.getByTestId('hc-answer')).toHaveText('RETREATNOW encrypts to JHRQZSYXFFAG with this 3 × 3 key (padded with X).');
  await expect(page.getByTestId('hc-line').nth(3)).toHaveText('10 letters do not fill the last block of 3, so two padding X are added: RETREATNOWXX.');
  await page.getByTestId('hc-pad').fill('q');
  await expect(page.getByTestId('hc-answer')).toHaveText('RETREATNOW encrypts to JHRQZSYXFMAQ with this 3 × 3 key (padded with Q).');
  await both(page, '/lab/hill 3 × 3 padded', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('hc-key').fill('2 4; 1 3');
  await expect(page.getByTestId('hc-error')).toHaveText(
    'This key cannot be undone: det K ≡ 2 (mod 26) shares a factor with 26, so K has no inverse. Pick a key whose determinant is odd and not a multiple of 13. Showing the last answer that worked.',
  );
  await expect(page.getByTestId('hc-answer')).toHaveText('RETREATNOW encrypts to JHRQZSYXFMAQ with this 3 × 3 key (padded with Q).');
  await page.getByTestId('hc-key').fill('6 24 1; 13 16 10; 20 17 15');
  await page.getByTestId('hc-mode-decrypt').click();
  await expect(page.getByTestId('hc-error')).toContainText('To decrypt, the ciphertext needs a multiple of 3 letters; it has 10.');
  await page.getByTestId('hc-text').fill('FRFMKCFRJGBF');
  await page.getByTestId('hc-key').fill('3 3; 2 5');
  await expect(page.getByTestId('hc-error')).toHaveCount(0);
  await expect(page.getByTestId('hc-answer')).toHaveText('FRFMKCFRJGBF decrypts to ATTACKATDAWN with K⁻¹ = [15 17; 20 9].');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=hill&seed=7');
  const set = practiceSet(7, 5, ['hill']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Hill cipher');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
