import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The peephole lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Peephole lab: every kind of change pass by pass, a loop with a jump chain, dead code, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('peephole');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 529');
  await page.getByTestId('lab-peephole').click();
  await expect(page).toHaveURL(/\/lab\/peephole$/);

  await expect(page.getByTestId('ph-answer')).toHaveText('10 changes in 3 passes (redundant load/store × 1, self copy × 1, algebraic identity × 1, strength reduction × 1, jump chaining × 1, jump to the next line × 2, unreachable code × 1, unused label × 2) take the code from 9 to 3 instructions.');
  await expect(page.getByTestId('ph-final')).toHaveText('Final code: MOV a, R0; SHL #3, R0; HALT');
  await expect(page.getByTestId('ph-pass-1')).toHaveText('Pass 1 (7 changes): MOV a, R0; SHL #3, R0; JMP L2; L1:; L2:; HALT');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Pass 1, redundant load/store: MOV R0, a deleted. After MOV a, R0, R0 and a already hold the same value.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Pass 1, jump chaining: JMP L1 → JMP L2. L1 only jumps on to L2, so jump there directly.');
  await both(page, '/lab/peephole all rules', findings);

  await page.getByTestId('ph-example-1').click();
  await expect(page.getByTestId('ph-answer')).toHaveText('5 changes in 2 passes (redundant load/store × 1, strength reduction × 1, jump chaining × 1, jump to the next line × 1, unused label × 1) take the code from 10 to 8 instructions.');
  await expect(page.getByTestId('lab-note')).toHaveText('The code as typed. Step through each change.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Pass 1, jump chaining: JZ R1, L2 → JZ R1, L3. L2 only jumps on to L3, so jump there directly.');
  await page.getByTestId('ph-example-2').click();
  await expect(page.getByTestId('ph-final')).toHaveText('Final code: MOV x, R0; MOV R0, y; HALT');
  await both(page, '/lab/peephole dead code', findings);
  await page.getByTestId('ph-example-3').click();
  await expect(page.getByTestId('ph-answer')).toHaveText('No rule applies: the 4 instructions are already as short as these peephole rules can make them.');
  await expect(page.getByTestId('ph-pass-1')).toHaveText('No pass changes anything.');

  // Typed code, then mistakes keep the last answer.
  await page.getByTestId('ph-code').fill('MOV x, R1\nMUL #1, R1\nMOV R1, y');
  await expect(page.getByTestId('ph-answer')).toHaveText('1 change in 1 pass (algebraic identity × 1) takes the code from 3 to 2 instructions.');
  await page.getByTestId('ph-code').fill('MOV x, R1\nJMP L7');
  await expect(page.getByTestId('ph-error')).toHaveText('There is a jump to L7, but no line is labelled L7:. Showing the last answer that worked.');
  await expect(page.getByTestId('ph-answer')).toContainText('takes the code from 3 to 2 instructions.');
  await page.getByTestId('ph-code').fill('MOV x, #1');
  await expect(page.getByTestId('ph-error')).toHaveText('Line 1: the destination "#1" must be a register or a variable. Showing the last answer that worked.');
  await page.getByTestId('ph-code').fill('MOV x, R1\nJMP L7\nL7: HALT');
  await expect(page.getByTestId('ph-error')).toHaveCount(0);
  await expect(page.getByTestId('ph-final')).toHaveText('Final code: MOV x, R1; HALT');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=peephole&seed=7');
  const set = practiceSet(7, 5, ['peephole']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Peephole optimisation');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
