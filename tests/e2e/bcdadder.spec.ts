import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The BCD adder lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('BCD adder lab: digit stages, the +0110 correction, carries, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('bcd adder');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 513');
  await page.getByTestId('lab-decimal').click();
  await expect(page).toHaveURL(/\/lab\/bcdadder$/);

  await expect(page.getByTestId('ba-answer')).toHaveText('478 + 356 = 834. In BCD: 0100 0111 1000 + 0011 0101 0110 = 1000 0011 0100. 2 of 3 digit stages needed the +0110 correction.');
  await expect(page.getByTestId('lab-note')).toHaveText('units: 8 + 6 = 14, binary 01110. Z8·Z4 = 1 and Z8·Z2 = 1, so C = 1: add 0110 to get 0100 (4) and carry 1.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('tens: 7 + 5 + 1 = 13, binary 01101. Z8·Z4 = 1, so C = 1: add 0110 to get 0011 (3) and carry 1.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('hundreds: 4 + 3 + 1 = 8, binary 01000. C = 0, so 1000 (8) is already a valid digit; carry 0.');
  await expect(page.getByTestId('ba-table')).toContainText('0 1101');
  await both(page, '/lab/bcdadder 478 + 356', findings);

  await page.getByTestId('ba-example-1').click();
  await expect(page.getByTestId('ba-answer')).toHaveText('8 + 9 = 17. In BCD: 1000 + 1001 = 0001 0111. 1 of 1 digit stage needed the +0110 correction, and the last carry becomes a new digit 1.');
  await expect(page.getByTestId('lab-note')).toHaveText('units: 8 + 9 = 17, binary 10001. K = 1, so C = 1: add 0110 to get 0111 (7) and carry 1.');

  await page.getByTestId('ba-example-3').click();
  await expect(page.getByTestId('ba-answer')).toHaveText('2041 + 3532 + 1 = 5574. In BCD: 0010 0000 0100 0001 + 0011 0101 0011 0010 + 1 = 0101 0101 0111 0100. 0 of 4 digit stages needed the +0110 correction.');
  await both(page, '/lab/bcdadder no corrections', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ba-cin').fill('2');
  await expect(page.getByTestId('ba-error')).toContainText('The carry into the units stage is 0 or 1.');
  await expect(page.getByTestId('ba-answer')).toContainText('2041 + 3532 + 1 = 5574.');
  await page.getByTestId('ba-cin').fill('0');
  await page.getByTestId('ba-a').fill('1234567');
  await expect(page.getByTestId('ba-error')).toContainText('A may have at most 6 digits.');
  await page.getByTestId('ba-a').fill('15');
  await page.getByTestId('ba-b').fill('27');
  await expect(page.getByTestId('ba-error')).toHaveCount(0);
  await expect(page.getByTestId('ba-answer')).toHaveText('15 + 27 = 42. In BCD: 0001 0101 + 0010 0111 = 0100 0010. 1 of 2 digit stages needed the +0110 correction.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=bcdadder&seed=7');
  const set = practiceSet(7, 5, ['bcdadder']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('BCD adder');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
