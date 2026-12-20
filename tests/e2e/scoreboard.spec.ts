import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The scoreboarding lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('scoreboarding lab: the textbook table, hazards, cycle by cycle, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('scoreboard');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 445');
  await page.getByTestId('lab-scoreboarding').click();
  await expect(page).toHaveURL(/\/lab\/scoreboard$/);

  await expect(page.getByTestId('sb-answer')).toHaveText('The 6 instructions finish in cycle 62, when 5 (DIV.D F10, F0, F6) writes its result.');
  await expect(page.getByTestId('sb-line').nth(6)).toHaveText(
    '6. ADD.D F6, F8, F2 on Add: issue 13, read operands 14, execution done 16, write result 22; issue waits for a free Add unit (Add is busy with 4 until it writes in cycle 12); write waits for WAR on F6: 5 reads it in cycle 21.',
  );
  await expect(page.getByTestId('sb-line').nth(7)).toHaveText('Stall cycles by cause: structural 7, RAW 15, WAR 5.');
  await expect(page.getByTestId('lab-note')).toHaveText('End of cycle 1: 1 issued; 2 not issued; 3 not issued; 4 not issued; 5 not issued; 6 not issued.');
  await expect(page.getByTestId('sb-regs')).toHaveText('Register result status: F6 ← Integer.');
  for (let i = 0; i < 8; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('End of cycle 9: 1 finished; 2 finished; 3 read operands; 4 read operands; 5 waiting for operands; 6 not issued.');
  await expect(page.getByTestId('sb-regs')).toHaveText('Register result status: F0 ← Mult1, F8 ← Add, F10 ← Divide.');
  await both(page, '/lab/scoreboard textbook', findings);
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('sb-regs')).toHaveText('Register result status: no register is waiting for a result.');

  await page.getByTestId('sb-example-1').click();
  await expect(page.getByTestId('sb-answer')).toHaveText('The 4 instructions finish in cycle 60, when 4 (MUL.D F6, F10, F8) writes its result.');
  await expect(page.getByTestId('sb-line').nth(3)).toHaveText('3. SUB.D F8, F10, F14 on Add2: issue 3, read operands 4, execution done 6, write result 45; write waits for WAR on F8: 2 reads it in cycle 44.');
  await expect(page.getByTestId('sb-line').nth(4)).toHaveText('4. MUL.D F6, F10, F8 on Mult1: issue 48, read operands 49, execution done 59, write result 60; issue waits for WAW on F6: 2 writes it in cycle 47.');
  await both(page, '/lab/scoreboard waw war', findings);

  await page.getByTestId('sb-example-3').click();
  await expect(page.getByTestId('sb-answer')).toHaveText('The 4 instructions finish in cycle 28, when 4 (ADD.D F20, F2, F8) writes its result.');
  await page.getByTestId('sb-units').fill('1 2 2 1');
  await expect(page.getByTestId('sb-answer')).toHaveText('The 4 instructions finish in cycle 15, when 4 (ADD.D F20, F2, F8) writes its result.');

  // Mistakes keep the last answer.
  await page.getByTestId('sb-latency').fill('1 4 10');
  await expect(page.getByTestId('sb-error')).toContainText('Type 4 latencies (integer, add, multiply, divide), like 1 2 10 40.');
  await expect(page.getByTestId('sb-answer')).toHaveText('The 4 instructions finish in cycle 15, when 4 (ADD.D F20, F2, F8) writes its result.');
  await page.getByTestId('sb-latency').fill('1 4 10 40');
  await page.getByTestId('sb-code').fill('ADD.D F2, F4, F6\nJMP F2');
  await expect(page.getByTestId('sb-error')).toContainText('Line 2: "JMP" is not an instruction this lab knows.');
  await expect(page.getByTestId('sb-answer')).toHaveText('The 4 instructions finish in cycle 15, when 4 (ADD.D F20, F2, F8) writes its result.');
  await page.getByTestId('sb-code').fill('ADD.D F2, F4, F6');
  await expect(page.getByTestId('sb-error')).toHaveCount(0);
  await expect(page.getByTestId('sb-answer')).toHaveText('The instruction finishes in cycle 7, when 1 (ADD.D F2, F4, F6) writes its result.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=scoreboard&seed=7');
  const set = practiceSet(7, 5, ['scoreboard']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Scoreboarding');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
