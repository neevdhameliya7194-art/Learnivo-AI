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

test('Hardware multithreading lab: four policies, wasted slots, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('multithreading');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 755');
  await page.getByTestId('lab-hardware').click();
  await expect(page).toHaveURL(/\/lab\/hwthreads$/);

  await expect(page.getByTestId('ht-answer')).toHaveText('SMT: 11 instructions in 6 cycles, IPC 1.833. 11 of 24 slots are used (45.83%).');
  await expect(page.getByTestId('ht-waste')).toHaveText('Empty slots: 4 in cycles with nothing at all (vertical waste) and 9 beside other instructions (horizontal waste).');
  await expect(page.getByRole('img', { name: 'SMT, cycle by cycle: 1: A A B B; 2: A B; 3: empty; 4: B B; 5: B; 6: A A.' })).toBeVisible();
  await both(page, '/lab/hwthreads smt', findings);
  await page.getByTestId('ht-policy-coarse').click();
  await expect(page.getByTestId('ht-answer')).toHaveText('Coarse-grained: 11 instructions in 9 cycles, IPC 1.222. 11 of 36 slots are used (30.56%).');
  await expect(page.getByText('changing the thread', { exact: true })).toBeVisible();
  await both(page, '/lab/hwthreads coarse', findings);

  // Four threads: changing costs more than it brings here.
  await page.getByTestId('ht-example-1').click();
  await expect(page.getByTestId('ht-answer')).toContainText('26 instructions in 27 cycles');
  await page.getByTestId('ht-policy-one').click();
  await expect(page.getByTestId('ht-answer')).toContainText('One after another: 26 instructions in 26 cycles, IPC 1.');
  await both(page, '/lab/hwthreads four threads', findings);
  await page.getByTestId('ht-policy-fine').click();
  await expect(page.getByTestId('ht-answer')).toContainText('26 instructions in 14 cycles, IPC 1.857.');
  await page.getByTestId('ht-example-2').click();
  await expect(page.getByTestId('ht-answer')).toContainText('21 instructions in 16 cycles, IPC 1.313.');
  await expect(page.getByTestId('ht-table')).toContainText('SMT');

  // Mistakes keep the last answer.
  await page.getByTestId('ht-threads').fill('2 5');
  await expect(page.getByTestId('ht-error')).toHaveText('Thread A: a group has 1 to 4 instructions, because the core issues at most 4 per cycle. Showing the last answer that worked.');
  await expect(page.getByTestId('ht-answer')).toContainText('21 instructions');
  await page.getByTestId('ht-threads').fill('2 4');
  await expect(page.getByTestId('ht-error')).toHaveCount(0);
  await expect(page.getByTestId('ht-answer')).toContainText('6 instructions in 2 cycles, IPC 3.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=hwthreads&seed=7');
  const set = practiceSet(7, 5, ['hwthreads']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Hardware multithreading');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
