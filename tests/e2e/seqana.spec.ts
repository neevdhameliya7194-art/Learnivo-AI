import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The sequential circuit analysis lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Sequential circuit analysis lab: state table, Mealy and Moore, unreachable states, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('sequential circuit');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 2 of 475');
  await page.getByTestId('lab-sequential').click();
  await expect(page).toHaveURL(/\/lab\/seqana$/);

  await expect(page.getByTestId('sa-answer')).toHaveText('AB: 00 → 00 → 01 → 11 → 10 → 00. Y = 0 0 0 0 1. It is a Mealy machine: Y depends on x as well as the state.');
  await expect(page.getByTestId('sa-kinds')).toHaveText('Flip-flops A: D, B: D. Input x is used.');
  await expect(page.getByTestId('lab-note')).toHaveText('Clock 1: state AB = 00, x = 0. DA = 0, DB = 0, so the next state is 00. Y = 0.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Clock 2: state AB = 00, x = 1. DA = 0, DB = 1, so the next state is 01. Y = 0.');
  await expect(page.getByTestId('sa-table')).toContainText('01');
  await both(page, '/lab/seqana D flip-flops', findings);

  await page.getByTestId('sa-example-2').click();
  await expect(page.getByTestId('sa-answer')).toHaveText('AB: 00 → 01 → 10 → 11 → 00 → 00. Y = 0 0 0 1 0. It is a Moore machine: Y depends only on the state.');
  await page.getByTestId('sa-example-3').click();
  await expect(page.getByTestId('sa-answer')).toHaveText('AB: 00 → 01 → 10 → 00 → 01. It has no output equation.');
  await expect(page.getByTestId('sa-unreachable')).toHaveText('Never reached from 00: 11.');
  await expect(page.getByTestId('sa-kinds')).toHaveText('Flip-flops A: D, B: D. The circuit has no input, so the x bits only count the clocks.');
  await both(page, '/lab/seqana counter', findings);
  await page.getByTestId('sa-example-1').click();
  await expect(page.getByTestId('sa-answer')).toHaveText('AB: 00 → 01 → 11 → 11 → 11 → 00. It has no output equation.');
  await expect(page.getByTestId('sa-kinds')).toHaveText('Flip-flops A: JK, B: JK. Input x is used.');

  // Mistakes keep the last answer.
  await page.getByTestId('sa-equations').fill('JA = X');
  await expect(page.getByTestId('sa-error')).toContainText('Flip-flop A has J but no K. Give both JA and KA.');
  await expect(page.getByTestId('sa-answer')).toHaveText('AB: 00 → 01 → 11 → 11 → 11 → 00. It has no output equation.');
  await page.getByTestId('sa-equations').fill('TA = X; Z = A');
  await expect(page.getByTestId('sa-error')).toContainText('The start state needs 1 bit');
  await page.getByTestId('sa-start').fill('1');
  await expect(page.getByTestId('sa-error')).toHaveCount(0);
  await page.getByTestId('sa-inputs').fill('1 0 1');
  await expect(page.getByTestId('sa-answer')).toHaveText('A: 1 → 0 → 0 → 1. Z = 1 0 0. It is a Moore machine: Z depends only on the state.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=seqana&seed=7');
  const set = practiceSet(7, 5, ['seqana']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Sequential circuit analysis');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
