import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The basic computer lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Basic computer lab: assembly, fetch/decode/execute cycle by cycle, memory, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('fetch decode');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 549');
  await page.getByTestId('lab-basic').click();
  await expect(page).toHaveURL(/\/lab\/basiccomp$/);

  await expect(page.getByTestId('bcu-answer')).toHaveText('The program runs 4 instructions in 21 clock cycles and halts with AC = 003C (60) and E = 1. Memory changed: C = 003C (60).');
  await expect(page.getByTestId('lab-note')).toHaveText('T0: AR ← PC. Fetch: the address of the next instruction, 100, goes to AR.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('T1: IR ← M[AR], PC ← PC + 1. Fetch: IR gets the word 2104 at 100 and PC moves on to 101.');
  await expect(page.getByTestId('bcu-mem-106')).toContainText('0000');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('T3: HLT: S ← 0, SC ← 0. Halt: the start-stop flip-flop S is cleared and the computer stops.');
  await expect(page.getByTestId('bcu-mem-106')).toContainText('003C');
  await both(page, '/lab/basiccomp add', findings);

  await page.getByTestId('bcu-example-1').click();
  await expect(page.getByTestId('bcu-answer')).toHaveText('The program runs 4 instructions in 18 clock cycles and halts with AC = FFE7 (−25) and E = 0.');
  for (let i = 0; i < 3; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('T3: AR ← M[AR]. Indirect: the word at 104 holds the effective address 105.');

  await page.getByTestId('bcu-example-2').click();
  await expect(page.getByTestId('bcu-answer')).toHaveText('The program runs 20 instructions in 115 clock cycles and halts with AC = 001C (28) and E = 0. Memory changed: CTR = 0000 (0), SUM = 001C (28).');
  await both(page, '/lab/basiccomp loop', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('bcu-text').fill('LDA Q\nHLT');
  await expect(page.getByTestId('bcu-error')).toHaveText('Line 1: Q is not a label in the program or a hex address up to FFF. Showing the last answer that worked.');
  await expect(page.getByTestId('bcu-answer')).toContainText('SUM = 001C (28)');
  await page.getByTestId('bcu-example-3').click();
  await expect(page.getByTestId('bcu-error')).toHaveCount(0);
  await expect(page.getByTestId('bcu-answer')).toHaveText('The program runs 10 instructions in 48 clock cycles and halts with AC = 00F0 (240) and E = 0. Memory changed: X = 00F0 (240), SH4 = 0102 (258).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=basiccomp&seed=7');
  const set = practiceSet(7, 5, ['basiccomp']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Basic computer instruction cycle');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
