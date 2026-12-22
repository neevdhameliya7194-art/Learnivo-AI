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

test('Nim lab: Grundy numbers, XOR, winning moves, a game played out, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('grundy');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 518');
  await page.getByTestId('lab-nim').click();
  await expect(page).toHaveURL(/\/lab\/nim$/);

  await expect(page.getByTestId('nim-answer')).toHaveText('The XOR of the Grundy numbers is 2, so the first player wins with best play.');
  await expect(page.getByTestId('nim-line').nth(1)).toHaveText('XOR in binary: 011 ⊕ 100 ⊕ 101 = 010 = 2.');
  await expect(page.getByTestId('nim-line').nth(2)).toHaveText('Winning moves (each makes the XOR 0): heap 1: take 2, leaving 1.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('A takes 2 from heap 1, leaving 1, 4, 5. The XOR is 0 again.');
  await expect(page.getByTestId('nim-xor')).toHaveText('XOR now: 1 ⊕ 4 ⊕ 5 = 0.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toContainText('No move is left, so A wins.');
  await both(page, '/lab/nim classic', findings);

  await page.getByTestId('nim-example-2').click();
  await expect(page.getByTestId('nim-line').nth(2)).toHaveText('Winning moves (each makes the XOR 0): heap 1: take 1, leaving 20.');
  await both(page, '/lab/nim 21 counters', findings);
  await page.getByTestId('nim-example-1').click();
  await expect(page.getByTestId('nim-answer')).toHaveText('The XOR of the Grundy numbers is 0, so the second player wins with best play.');

  // Mistakes keep the last answer.
  await page.getByTestId('nim-takes').fill('0 1');
  await expect(page.getByTestId('nim-error')).toHaveText('"0" cannot be taken. Use whole numbers from 1 to 31, or write any. Showing the last answer that worked.');
  await expect(page.getByTestId('nim-answer')).toContainText('second player wins');
  await page.getByTestId('nim-takes').fill('1 2');
  await expect(page.getByTestId('nim-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=nim&seed=7');
  const set = practiceSet(7, 5, ['nim']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Nim and Grundy numbers');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
