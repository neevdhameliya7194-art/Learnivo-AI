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

test('Two-pass assembler lab: symbol table, literal pools, machine code, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('assembler');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 761');
  await page.getByTestId('lab-two-pass').click();
  await expect(page).toHaveURL(/\/lab\/asmtwo$/);

  await expect(page.getByTestId('as-answer')).toHaveText('The program fills addresses 100 to 109 (10 words), with 3 symbols.');
  await expect(page.getByTestId('as-pass')).toHaveText('Pass 1: find the addresses');
  await expect(page.getByTestId('lab-note')).toHaveText('The location counter (LC) starts at 100.');
  await expect(page.getByTestId('as-symbols')).toHaveText('The symbol table is empty.');
  await expect(page.getByTestId('as-forward')).toContainText('Used before they are defined: A, B, SUM.');
  await both(page, '/lab/asmtwo pass 1', findings);
  for (let i = 0; i < 15; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('as-pass')).toHaveText('Pass 2: write the code');
  await expect(page.getByTestId('lab-note')).toHaveText('MOVER is opcode 04, AREG is 1, A is at 107. The word at 102 is 04 1 107.');
  await expect(page.getByTestId('as-code-3')).toHaveText('04 1 107');
  await expect(page.getByTestId('as-code-4')).toHaveText('');
  await expect(page.getByTestId('as-symbols')).toContainText('109');
  await both(page, '/lab/asmtwo pass 2', findings);

  await page.getByTestId('as-example-2').click();
  await expect(page.getByTestId('as-answer')).toHaveText('The program fills addresses 300 to 311 (12 words), with 3 symbols and 3 literals.');
  for (let i = 0; i < 3; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText("The waiting literals get addresses: ='5' at 302, ='7' at 303.");
  await expect(page.getByTestId('as-literals')).toContainText('303');
  await both(page, '/lab/asmtwo literal pools', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('as-source').fill('START 100\nREAD X\nEND');
  await expect(page.getByTestId('as-error')).toHaveText('Line 2: X is used but never defined. Showing the last answer that worked.');
  await expect(page.getByTestId('as-answer')).toContainText('300 to 311');
  await page.getByTestId('as-source').fill('START 100\nREAD X\nX: DS 1\nEND');
  await expect(page.getByTestId('as-error')).toHaveCount(0);
  await expect(page.getByTestId('as-answer')).toHaveText('The program fills addresses 100 to 101 (2 words), with 1 symbol.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=asmtwo&seed=7');
  const set = practiceSet(7, 5, ['asmtwo']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Two-pass assembler');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
