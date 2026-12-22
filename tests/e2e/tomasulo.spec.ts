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

test('Tomasulo lab: textbook table, stations by cycle, renaming, busy bus, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('reservation stations');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 544');
  await page.getByTestId('lab-tomasulo’s').click();
  await expect(page).toHaveURL(/\/lab\/tomasulo$/);

  await expect(page.getByTestId('tom-answer')).toHaveText('The 6 instructions finish in cycle 57, when 5 (DIV.D F10, F0, F6) writes its result.');
  await expect(page.getByTestId('tom-line').nth(2)).toHaveText('3. MUL.D F0, F2, F4 in Mult1: issue 3, execute 6–15, write 16; execution waits for F2 from Mem2 (2) until cycle 5.');
  await expect(page.getByTestId('tom-line').nth(7)).toHaveText('Hazards removed by renaming: WAW on F6 (1 and 6), WAR on F6 (5 and 6), WAR on F6 (4 and 6).');
  for (let i = 0; i < 4; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText(
    'End of cycle 5: 1 finished; 2 result on the bus; 3 waiting for operands; 4 waiting for operands; 5 issued to Mult2; 6 not issued.',
  );
  await expect(page.getByTestId('tom-regs')).toHaveText('Register status: F0 ← Mult1, F8 ← Add1, F10 ← Mult2.');
  await expect(page.getByTestId('tom-stations-table')).toContainText('result 2');
  await both(page, '/lab/tomasulo textbook', findings);

  await page.getByTestId('tom-example-1').click();
  await expect(page.getByTestId('tom-line').nth(5)).toHaveText('Hazards removed by renaming: WAR on F8 (2 and 3), WAW on F6 (2 and 4).');
  await expect(page.getByTestId('tom-line').nth(6)).toHaveText('Out of order: 3, 4 wrote before an older instruction.');
  await page.getByTestId('tom-example-3').click();
  await expect(page.getByTestId('tom-line').nth(1)).toHaveText('2. ADD.D F6, F8, F10 in Add1: issue 2, execute 3–5, write 7; the bus was busy with an older result for 1 cycle.');
  await expect(page.getByTestId('tom-line').nth(4)).toHaveText('Cycles spent waiting: for a station 9, for operands 0, for the bus 1.');
  await both(page, '/lab/tomasulo busy bus', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('tom-code').fill('DADD R1, R2, R3');
  await expect(page.getByTestId('tom-error')).toHaveText(
    'Line 1: this lab follows floating-point code. Use L.D, S.D, ADD.D, SUB.D, MUL.D or DIV.D with F registers. Showing the last answer that worked.',
  );
  await expect(page.getByTestId('tom-answer')).toHaveText('The 4 instructions finish in cycle 17, when 4 (ADD.D F14, F12, F6) writes its result.');
  await page.getByTestId('tom-code').fill('ADD.D F2, F4, F6');
  await expect(page.getByTestId('tom-error')).toHaveCount(0);
  await expect(page.getByTestId('tom-answer')).toHaveText('The instruction finishes in cycle 5, when 1 (ADD.D F2, F4, F6) writes its result.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=tomasulo&seed=7');
  const set = practiceSet(7, 5, ['tomasulo']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Tomasulo timing');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
