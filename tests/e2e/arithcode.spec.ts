import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// This lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Arithmetic coding lab: narrowing intervals, the shortest safe code, decoding, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('arithmetic coding');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 572');
  await page.getByTestId('lab-arithmetic').click();
  await expect(page).toHaveURL(/\/lab\/arithcode$/);

  await expect(page.getByTestId('arc-answer')).toHaveText('BACA becomes the interval [0.59375, 0.609375). Its code is 100110 (6 bits), which is 0.59375.');
  await expect(page.getByTestId('lab-note')).toHaveText('Symbol 1: B owns [0.5, 0.75) of the current interval [0, 1), so keep [0.5, 0.75), width 0.25.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Symbol 2: A owns [0, 0.5) of the current interval [0.5, 0.75), so keep [0.5, 0.625), width 0.125.');
  await expect(page.getByTestId('arc-line').nth(3)).toHaveText('A fixed-length code for 3 symbols would use 4 × 2 = 8 bits.');
  await expect(page.getByTestId('arc-decode')).toContainText('0.5938');
  await both(page, '/lab/arithcode BACA', findings);

  await page.getByTestId('arc-example-1').click();
  await expect(page.getByTestId('arc-answer')).toHaveText('1321 becomes the interval [0.7712, 0.773504). Its code is 110001011 (9 bits), which is 0.771484375.');
  await expect(page.getByTestId('arc-table')).toContainText('0.002304');
  await both(page, '/lab/arithcode uneven', findings);
  await page.getByTestId('arc-example-3').click();
  await expect(page.getByTestId('arc-line').nth(1)).toHaveText('Information in the message: −log2(width) = 13.29 bits. The code uses 14, and never needs more than 2 extra bits for the whole message.');

  // Mistakes keep the last answer.
  await page.getByTestId('arc-message').fill('BBZ');
  await expect(page.getByTestId('arc-error')).toHaveText('Z is in the message but has no probability. Showing the last answer that worked.');
  await expect(page.getByTestId('arc-answer')).toContainText('BBBB becomes');
  await page.getByTestId('arc-message').fill('AAAA');
  await expect(page.getByTestId('arc-error')).toHaveCount(0);
  await expect(page.getByTestId('arc-answer')).toContainText('AAAA becomes the interval [0, 0.6561).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=arithcode&seed=7');
  const set = practiceSet(7, 5, ['arithcode']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Arithmetic coding intervals');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
