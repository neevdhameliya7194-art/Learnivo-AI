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

test('Tower of Hanoi lab: whole tower, mixed positions, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('hanoi');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 584');
  await page.getByTestId('lab-tower').click();
  await expect(page).toHaveURL(/\/lab\/hanoi$/);

  await expect(page.getByTestId('hn-answer')).toHaveText('7 moves are enough to bring all 3 discs to C, and no fewer.');
  for (let i = 0; i < 4; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Move 4: disc 3 from A to C. Discs 1 and 2 wait on B.');
  await both(page, '/lab/hanoi three discs', findings);

  await page.getByTestId('hn-example-1').click();
  await expect(page.getByTestId('hn-answer')).toHaveText('31 moves are enough to bring all 5 discs to C, and no fewer.');
  await expect(page.getByTestId('hn-line').nth(6)).toHaveText('Moves of each disc, the smallest first: 16, 8, 4, 2, 1.');
  await page.getByTestId('hn-example-2').click();
  await expect(page.getByTestId('hn-answer')).toHaveText('11 moves are enough to bring all 4 discs to C, and no fewer.');
  await expect(page.getByTestId('hn-line').nth(1)).toHaveText('Disc 3 must be on B and is there already: 0 moves added.');
  await page.getByTestId('hn-example-4').click();
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Move 255: disc 1 from C to B. The smallest disc moves every second time. Done.');
  await both(page, '/lab/hanoi eight discs', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('hn-start').fill('AAD');
  await expect(page.getByTestId('hn-error')).toHaveText('Give 1 to 8 letters A, B or C, one for each disc, the largest disc first. Showing the last answer that worked.');
  await expect(page.getByTestId('hn-answer')).toHaveText('255 moves are enough to bring all 8 discs to B, and no fewer.');
  await page.getByTestId('hn-start').fill('BBB');
  await expect(page.getByTestId('hn-error')).toHaveCount(0);
  await expect(page.getByTestId('hn-answer')).toHaveText('All 3 discs are on B already.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=hanoi&seed=7');
  const set = practiceSet(7, 5, ['hanoi']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Tower of Hanoi');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
