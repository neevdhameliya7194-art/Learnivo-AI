import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Hamming distance lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Hamming distance lab: pair distances, d_min, decoding, ties, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('minimum distance');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 417');
  await page.getByTestId('lab-hamming').click();
  await expect(page).toHaveURL(/\/lab\/codedist$/);

  const FIRST = 'd_min = 3: the code detects up to 2 and corrects up to 1 bit error. 01001 is not a codeword: error detected. The nearest codeword is 01011 (distance 1 ≤ t = 1), so it is corrected to 01011.';
  await expect(page.getByTestId('hd-answer')).toHaveText(FIRST);
  await expect(page.getByTestId('hd-line').nth(4)).toHaveText('Hamming bound: 4 × (C(5,0) + C(5,1)) = 4 × 6 = 24 ≤ 2^5 = 32');
  await expect(page.getByTestId('hd-step')).toHaveText('Pair 1 of 6: d(00000, 01011) = 3');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('00000 XOR 11110 = 11110: 4 positions differ.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('hd-step')).toHaveText('Pair 4 of 6: d(01011, 10101) = 4');
  await expect(page.getByTestId('hd-verdict')).toHaveText('01001 is not a codeword: error detected. The nearest codeword is 01011 (distance 1 ≤ t = 1), so it is corrected to 01011.');
  await both(page, '/lab/codedist (5, 2) code', findings);

  await page.getByTestId('hd-example-1').click();
  await expect(page.getByTestId('hd-line').nth(1)).toHaveText('1 pair; the closest pair is 000 and 111 at distance 3');
  await expect(page.getByTestId('hd-line').nth(4)).toHaveText('Hamming bound: 2 × (C(3,0) + C(3,1)) = 2 × 4 = 8 ≤ 2^3 = 8: equal, a perfect code');
  await page.getByTestId('hd-example-2').click();
  await expect(page.getByTestId('hd-answer')).toHaveText('d_min = 2: the code detects up to 1 and corrects up to 0 bit errors. 100 is not a codeword, so an error is detected; 000, 101 and 110 are equally near (distance 1), so it cannot be corrected.');
  await page.getByTestId('hd-example-3').click();
  await expect(page.getByTestId('hd-verdict')).toHaveText('0011 is not a codeword, so an error is detected; 0000 and 1111 are equally near (distance 2), so it cannot be corrected.');
  await both(page, '/lab/codedist tie', findings);

  // Mistakes keep the last answer; clearing the received word hides decoding.
  await page.getByTestId('hd-example-0').click();
  await page.getByTestId('hd-words').fill('00000 0101');
  await expect(page.getByTestId('hd-error')).toContainText('Every codeword must have the same length: 00000 has 5 bits but 0101 has 4. Showing the last answer that worked.');
  await expect(page.getByTestId('hd-answer')).toHaveText(FIRST);
  await page.getByTestId('hd-words').fill('00000 01011 10101 11110');
  await page.getByTestId('hd-received').fill('012');
  await expect(page.getByTestId('hd-error')).toContainText('The received word must use only 0 and 1 (or leave it empty).');
  await page.getByTestId('hd-received').fill('');
  await expect(page.getByTestId('hd-error')).toHaveCount(0);
  await expect(page.getByTestId('hd-answer')).toHaveText('d_min = 3: the code detects up to 2 and corrects up to 1 bit error.');
  await expect(page.getByTestId('hd-verdict')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=codedist&seed=7');
  const set = practiceSet(7, 5, ['codedist']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Hamming distance of a code');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
