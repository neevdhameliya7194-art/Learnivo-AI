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

test('Race condition lab: interleavings, lost update, lock, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('lost update');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 585');
  await page.getByTestId('lab-race').click();
  await expect(page).toHaveURL(/\/lab\/racecond$/);

  await expect(page.getByTestId('rc-answer')).toHaveText('This schedule ends with x = 4. One thread at a time gives 5, so it is wrong: an update was lost.');
  await expect(page.getByTestId('rc-total')).toHaveText('The steps can be interleaved in 20 ways. 18 of them (90%) give a wrong value.');
  await expect(page.getByTestId('rc-outcome')).toHaveText(['x = 4: 9 ways, wrong', 'x = 5: 2 ways, correct', 'x = 6: 9 ways, wrong']);
  await expect(page.getByTestId('lab-note')).toHaveText('T1 loads x = 5 into its own register r1.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('T2 stores 4 in x. x was changed to 6 after T2 loaded it, and that change is now lost.');
  await expect(page.getByTestId('rc-regs')).toHaveText('After step 6: x = 4, r1 = 6, r2 = 4.');
  await both(page, '/lab/racecond lost update', findings);

  // The same turns with a lock.
  await page.getByTestId('rc-lock').click();
  await expect(page.getByTestId('rc-answer')).toHaveText('This schedule ends with x = 5. One thread at a time gives 5, so it is a correct result.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('T2 wants the lock, but T1 holds it. T2 waits.');
  await both(page, '/lab/racecond lock', findings);
  await page.getByTestId('rc-example-3').click();
  await expect(page.getByTestId('rc-outcome')).toHaveCount(3);
  await expect(page.getByTestId('rc-answer')).toContainText('ends with x = 1. One thread at a time gives 3');

  // Mistakes keep the last answer.
  await page.getByTestId('rc-ops').fill('+1 /2');
  await expect(page.getByTestId('rc-error')).toHaveText('"/2" is not an operation. Use +, − or * and a whole number up to 999, such as +1 or *2. Showing the last answer that worked.');
  await expect(page.getByTestId('rc-answer')).toContainText('ends with x = 1.');
  await page.getByTestId('rc-ops').fill('+1 *2 -3');
  await expect(page.getByTestId('rc-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=racecond&seed=7');
  const set = practiceSet(7, 5, ['racecond']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Race conditions');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
