import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The line coding lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('line coding lab: five line codes, bit stuffing both ways, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('manchester');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 140');
  await page.getByTestId('lab-line').click();
  await expect(page).toHaveURL(/\/lab\/linecode$/);

  await expect(page.getByTestId('line-answer')).toHaveText('Manchester: HL LH HL HL LH LH LH HL');
  await expect(page.getByTestId('line-rule')).toHaveText('Every bit changes level in the middle: 0 goes high to low and 1 goes low to high (IEEE 802.3).');
  await expect(page.getByTestId('line-changes')).toHaveText('The signal changes level 11 times in 8 bits.');
  await expect(page.getByTestId('line-flat')).toHaveText('Longest stretch with no change: 1 bit time.');
  await expect(page.getByTestId('line-dc')).toHaveText('Time high and time low are equal (4 bit times each), so this signal has no DC component.');
  await expect(page.getByTestId('line-table')).toContainText('high to low');
  await both(page, '/lab/linecode manchester', findings);

  await page.getByTestId('line-scheme-nrzi').click();
  await expect(page.getByTestId('line-answer')).toHaveText('NRZ-I: LL HH HH HH LL HH LL LL');
  await expect(page.getByTestId('line-rule')).toHaveText('A 1 changes the level at the start of the bit; a 0 leaves it as it was. The line is taken to be low before the first bit.');
  await expect(page.getByTestId('line-changes')).toHaveText('The signal changes level 4 times in 8 bits.');
  await page.getByTestId('line-scheme-diffman').click();
  await expect(page.getByTestId('line-answer')).toHaveText('Differential Manchester: HL LH LH LH HL LH HL HL');
  await page.getByTestId('line-scheme-ami').click();
  await expect(page.getByTestId('line-answer')).toHaveText('AMI: 00 HH 00 00 LL HH LL 00');
  await expect(page.getByTestId('line-flat')).toHaveText('Longest stretch with no change: 2 bit times.');
  await expect(page.getByTestId('line-table')).toContainText('negative pulse');
  await page.getByTestId('line-scheme-nrzl').click();
  await expect(page.getByTestId('line-answer')).toHaveText('NRZ-L: LL HH LL LL HH HH HH LL');
  await page.getByTestId('line-example-2').click();
  await expect(page.getByTestId('line-answer')).toHaveText('NRZ-L: LL LL LL LL LL LL LL LL');
  await expect(page.getByTestId('line-flat')).toHaveText('Longest stretch with no change: 8 bit times.');
  await expect(page.getByTestId('line-dc')).toHaveText('The signal is high for 0 bit times and low for 8, so this signal has a DC component.');

  // A mistake keeps the last answer.
  await page.getByTestId('line-data').fill('0102');
  await expect(page.getByTestId('line-error')).toContainText('"2" is not a bit. Use only 0 and 1.');
  await expect(page.getByTestId('line-answer')).toHaveText('NRZ-L: LL LL LL LL LL LL LL LL');
  await page.getByTestId('line-data').fill('10 11');
  await expect(page.getByTestId('line-error')).toHaveCount(0);
  await expect(page.getByTestId('line-answer')).toHaveText('NRZ-L: HH LL HH HH');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=linecode&seed=7');
  const lineSet = practiceSet(7, 5, ['linecode']);
  await page.getByTestId('practice-start').click();
  for (const q of lineSet) {
    await expect(page.getByTestId('practice-name')).toHaveText('Line coding');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  await page.goto('/lab/linecode');
  await page.getByTestId('line-tool-stuff').click();
  await expect(page.getByTestId('stuff-answer')).toHaveText('Stuffed: 011111010111110011111010');
  await expect(page.getByTestId('stuff-table')).toContainText('011111[0]1011111[0]011111[0]10');
  await expect(page.getByTestId('stuff-table')).toContainText('01111110');
  await expect(page.getByTestId('stuff-line-0')).toHaveText('A 0 is inserted after each run of five 1s: 3 bits added, at positions 7, 15, 22 of the stuffed stream.');
  await expect(page.getByTestId('stuff-line-1')).toHaveText('Length: 21 data bits + 3 stuffed = 24 bits.');
  await expect(page.getByTestId('stuff-line-2')).toHaveText('With the flag 01111110 at each end the frame is 40 bits long.');
  await both(page, '/lab/linecode stuffing', findings);
  await page.getByTestId('stuff-example-2').click();
  await expect(page.getByTestId('stuff-answer')).toHaveText('Stuffed: 111110111110');
  await page.getByTestId('stuff-example-3').click();
  await expect(page.getByTestId('stuff-answer')).toHaveText('Stuffed: 0110100101');
  await expect(page.getByTestId('stuff-line-0')).toHaveText('The data never has five 1s in a row, so nothing is inserted.');
  await page.getByTestId('stuff-data').fill('11x');
  await expect(page.getByTestId('stuff-error')).toContainText('"x" is not a bit. Use only 0 and 1.');
  await expect(page.getByTestId('stuff-answer')).toHaveText('Stuffed: 0110100101');

  await page.getByTestId('stuff-receive').click();
  await expect(page.getByTestId('stuff-error')).toHaveCount(0);
  await expect(page.getByTestId('stuff-answer')).toHaveText('Data: 011111101111101111110');
  await expect(page.getByTestId('stuff-line-0')).toHaveText('The 0 after each run of five 1s was stuffed by the sender and is removed: 3 bits, at positions 7, 15, 22.');
  await both(page, '/lab/linecode unstuffing', findings);
  await page.getByTestId('stuff-example-1').click();
  await expect(page.getByTestId('stuff-answer')).toHaveText('Data: 0001111111001111101000');
  await page.getByTestId('stuff-example-2').click();
  await expect(page.getByTestId('stuff-answer')).toHaveText('Data: 011111');
  await expect(page.getByTestId('stuff-line-1')).toHaveText('Length: 7 received bits − 1 = 6 data bits.');
  await page.getByTestId('stuff-example-3').click();
  await expect(page.getByTestId('stuff-error')).toContainText('Bits 3 to 8 are six 1s in a row.');
  await expect(page.getByTestId('stuff-answer')).toHaveText('Data: 011111');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=bitstuff&seed=7');
  const set = practiceSet(7, 5, ['bitstuff']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Bit stuffing');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
