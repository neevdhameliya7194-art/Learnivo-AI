import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The seven-segment decoder lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Seven-segment decoder lab: equations, common anode, no don’t-cares, invalid codes, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('seven-segment');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 386');
  await page.getByTestId('lab-seven-segment').click();
  await expect(page).toHaveURL(/\/lab\/sevenseg$/);

  await expect(page.getByTestId('ss-answer')).toHaveText('7 output equations with 42 literals in all. Code 0110 shows 6: segments a c d e f g.');
  await expect(page.getByTestId('ss-line').nth(0)).toHaveText("a = Σm(0, 2, 3, 5, 6, 7, 8, 9) + d(10, 11, 12, 13, 14, 15) = B'D' + BD + C + A  [6 literals]");
  await expect(page.getByTestId('ss-line').nth(3)).toHaveText("d = Σm(0, 2, 3, 5, 6, 8, 9) + d(10, 11, 12, 13, 14, 15) = BC'D + B'D' + B'C + CD' + A  [10 literals]");
  await both(page, '/lab/sevenseg textbook', findings);

  await page.getByTestId('ss-example-1').click();
  await expect(page.getByTestId('ss-answer')).toHaveText('7 output equations with 42 literals in all. Code 0010 shows 2: segments a b d e g.');
  await expect(page.getByTestId('ss-line').nth(4)).toHaveText("e' = Σm(1, 3, 4, 5, 7, 9) + d(10, 11, 12, 13, 14, 15) = BC' + D  [3 literals]");
  await both(page, '/lab/sevenseg common anode', findings);
  await page.getByTestId('ss-example-2').click();
  await expect(page.getByTestId('ss-answer')).toHaveText('7 output equations with 73 literals in all. Code 1001 shows 9: segments a b c d f g.');
  await page.getByTestId('ss-code').fill('1100');
  await expect(page.getByTestId('ss-answer')).toHaveText('7 output equations with 73 literals in all. Code 1100 is not BCD and the display stays blank.');
  await page.getByTestId('ss-example-3').click();
  await expect(page.getByTestId('ss-answer')).toHaveText('7 output equations with 42 literals in all. Code 1111 is not BCD; this circuit lights a b c d f g, which looks like 9.');
  await page.getByTestId('ss-tail7').click();
  await expect(page.getByTestId('ss-answer')).toHaveText('7 output equations with 39 literals in all. Code 1111 is not BCD; this circuit lights a b c d f g, which looks like 9.');
  await expect(page.getByTestId('ss-line').nth(5)).toHaveText("f = Σm(0, 4, 5, 6, 7, 8, 9) + d(10, 11, 12, 13, 14, 15) = C'D' + B + A  [4 literals]");

  // Mistakes keep the last answer.
  await page.getByTestId('ss-code').fill('012');
  await expect(page.getByTestId('ss-error')).toContainText('"012" is not a 4-bit code (A B C D, such as 0110) or a number from 0 to 15.');
  await expect(page.getByTestId('ss-answer')).toContainText('Code 1111 is not BCD');
  await page.getByTestId('ss-code').fill('3');
  await expect(page.getByTestId('ss-error')).toHaveCount(0);
  await expect(page.getByTestId('ss-answer')).toHaveText('7 output equations with 39 literals in all. Code 0011 shows 3: segments a b c d g.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=sevenseg&seed=7');
  const set = practiceSet(7, 5, ['sevenseg']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Seven-segment decoder');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
