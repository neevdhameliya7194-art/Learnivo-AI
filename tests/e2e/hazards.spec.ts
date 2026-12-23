import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The pipeline hazards lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Pipeline hazards lab: stalls, forwarding paths, cycle steps, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('load-use');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 563');
  await page.getByTestId('lab-pipeline').click();
  await expect(page).toHaveURL(/\/lab\/hazards$/);

  await expect(page.getByTestId('hz-answer')).toHaveText('With forwarding: 9 cycles for 4 instructions, 1 stall (instruction 2 waits 1 cycle for R1). Without forwarding: 14 cycles, 6 stalls.');
  await expect(page.getByTestId('lab-note')).toHaveText('Cycle 1: IF 1.');
  for (let k = 0; k < 4; k++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Cycle 5: IF 4, ID 3, EX 2 (R1 from MEM/WB), WB 1.');
  await expect(page.getByTestId('hz-table')).toContainText('R1 from 1: MEM/WB → EX');
  await expect(page.getByTestId('hz-table')).toContainText('R3 from 2: EX/MEM → EX');
  await both(page, '/lab/hazards forwarding', findings);

  await page.getByTestId('hz-forward-off').click();
  await expect(page.getByTestId('hz-answer')).toHaveText('Without forwarding: 14 cycles for 4 instructions, 6 stalls (instruction 2 waits 2 cycles for R1; 3 waits 2 cycles for R3; 4 waits 2 cycles for R5). With forwarding: 9 cycles, 1 stall.');
  await expect(page.getByTestId('hz-table')).toContainText('R5 from 3: register file');
  await both(page, '/lab/hazards no forwarding', findings);

  await page.getByTestId('hz-example-3').click();
  await expect(page.getByTestId('hz-answer')).toHaveText('With forwarding: 7 cycles for 3 instructions, 0 stalls. Without forwarding: 9 cycles, 2 stalls.');
  await expect(page.getByTestId('hz-table')).toContainText('R1 from 1: MEM/WB → MEM');

  // Mistakes keep the last answer.
  await page.getByTestId('hz-code').fill('MUL R1, R2, R3');
  await expect(page.getByTestId('hz-error')).toHaveText('Line 1: "MUL" is not an instruction here. Use ADD, SUB, AND, OR, XOR, SLT, ADDI, SUBI, ANDI, ORI, LW, SW or NOP. Showing the last answer that worked.');
  await expect(page.getByTestId('hz-answer')).toContainText('With forwarding: 7 cycles for 3 instructions');
  await page.getByTestId('hz-code').fill('ADD R1, R2, R3\nSUB R4, R1, R5');
  await expect(page.getByTestId('hz-error')).toHaveCount(0);
  await expect(page.getByTestId('hz-answer')).toHaveText('With forwarding: 6 cycles for 2 instructions, 0 stalls. Without forwarding: 8 cycles, 2 stalls.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=hazards&seed=7');
  const set = practiceSet(7, 5, ['hazards']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Pipeline hazards and forwarding');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
