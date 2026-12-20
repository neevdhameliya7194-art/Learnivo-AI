import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The fork() lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('fork() lab: process counts, the tree, && and ||, exit, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('printed');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 434');
  await page.getByTestId('lab-fork()').click();
  await expect(page).toHaveURL(/\/lab\/forktree$/);

  await expect(page.getByTestId('ft-answer')).toHaveText('The program ends with 8 processes (the original and 7 made by fork()); "hi" is printed 8 times.');
  await expect(page.getByTestId('lab-note')).toHaveText('P0 is the original process; it creates P1, P2, P3; it prints hi.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText("P1 is made by P0 at the 1st fork() in the code (it gets 0 there; its parent gets P1's pid); it creates P4, P5; it prints hi.");
  await expect(page.getByTestId('ft-table')).toContainText('fork 3');
  await both(page, '/lab/forktree three forks', findings);

  await page.getByTestId('ft-example-1').click();
  await expect(page.getByTestId('ft-answer')).toHaveText('The program ends with 8 processes (the original and 7 made by fork()); "hi" is printed 14 times.');
  await page.getByTestId('ft-example-2').click();
  await expect(page.getByTestId('ft-answer')).toHaveText('The program ends with 5 processes (the original and 4 made by fork()); "x" is printed 5 times.');
  await page.getByTestId('ft-example-3').click();
  await expect(page.getByTestId('ft-answer')).toHaveText('The program ends with 3 processes (the original and 2 made by fork()); "parent" is printed once, "end" is printed 3 times, "child" is printed once.');
  await both(page, '/lab/forktree child and parent', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ft-code').fill('fork(); x = 2;');
  await expect(page.getByTestId('ft-error')).toHaveText('"x" is not understood here: a statement is fork(), printf("…"), for, if or exit(0). Showing the last answer that worked.');
  await expect(page.getByTestId('ft-answer')).toContainText('3 processes');
  await page.getByTestId('ft-code').fill('for (i = 0; i < 9; i++) fork();');
  await expect(page.getByTestId('ft-error')).toHaveText('Keep loops to at most 6 rounds. Showing the last answer that worked.');
  await page.getByTestId('ft-code').fill('if (!fork()) exit(0); fork(); printf("z");');
  await expect(page.getByTestId('ft-error')).toHaveCount(0);
  await expect(page.getByTestId('ft-answer')).toHaveText('The program ends with 3 processes (the original and 2 made by fork()); "z" is printed twice.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=forktree&seed=7');
  const set = practiceSet(7, 5, ['forktree']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('fork() process count');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
