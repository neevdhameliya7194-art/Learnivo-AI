import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Playfair lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Playfair lab: the key square, the three rules, fillers, decrypting, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('playfair');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 468');
  await page.getByTestId('lab-playfair').click();
  await expect(page).toHaveURL(/\/lab\/playfair$/);

  await expect(page.getByTestId('pf-answer')).toHaveText('INSTRUMENTS splits into IN ST RU ME NT SX (1 filler added) and encrypts to GATLMZCLRQXA.');
  await expect(page.getByTestId('pf-output')).toHaveText('Ciphertext: GA TL MZ CL RQ XA');
  await expect(page.getByTestId('pf-keyletters')).toHaveText('Key letters MONARCHY first (in bold), then the rest of the alphabet; I and J share a cell.');
  await expect(page.getByTestId('lab-note')).toHaveText('Pair 1 of 6. IN → GA: I and N form a rectangle (rows 3 and 1, columns 4 and 3), so each letter takes the other corner in its own row.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Pair 2 of 6. ST → TL: S and T are in the same row, so each letter moves one place right.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Pair 4 of 6. ME → CL: M and E are in the same column, so each letter moves one place down.');
  await both(page, '/lab/playfair encrypt', findings);

  await page.getByTestId('pf-example-2').click();
  await expect(page.getByTestId('pf-answer')).toHaveText('BALLOONEXPRESS splits into BA LX LO ON EX PR ES SX (2 fillers added) and encrypts to CBIZSCESWUMAONQZ.');

  await page.getByTestId('pf-example-3').click();
  await expect(page.getByTestId('pf-answer')).toHaveText('BMODZBXDNABEKUDMUIXMMOUVIF decrypts to HIDETHEGOLDINTHETREXESTUMP; remove any X or Q fillers that do not belong to read the message.');
  await expect(page.getByTestId('lab-note')).toHaveText('Pair 1 of 13. BM → HI: B and M form a rectangle (rows 3 and 2, columns 1 and 5), so each letter takes the other corner in its own row.');
  await both(page, '/lab/playfair decrypt', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('pf-text').fill('instruments');
  await expect(page.getByTestId('pf-error')).toHaveText('The ciphertext has 11 letters; Playfair ciphertext always has an even number. Showing the last answer that worked.');
  await expect(page.getByTestId('pf-answer')).toContainText('decrypts to HIDETHEGOLDINTHETREXESTUMP');
  await page.getByTestId('pf-mode-encrypt').click();
  await expect(page.getByTestId('pf-error')).toHaveCount(0);
  await expect(page.getByTestId('pf-answer')).toContainText('INSTRUMENTS splits into IN ST RU ME NT SX');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=playfair&seed=7');
  const set = practiceSet(7, 5, ['playfair']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Playfair cipher');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
