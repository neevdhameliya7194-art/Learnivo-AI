import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The stride and lottery scheduling lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Stride and lottery scheduling lab: strides, passes step by step, lottery draws, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('lottery');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 536');
  await page.getByTestId('lab-stride').click();
  await expect(page).toHaveURL(/\/lab\/stride$/);

  await expect(page.getByTestId('sp-answer')).toHaveText('Over 16 quanta the fair shares are A 4, B 2, C 10. Stride scheduling gives A 4, B 2, C 10 (at most 0 off at the end); lottery with seed 7 gives A 5, B 2, C 9 (at most 1 off).');
  await expect(page.getByTestId('sp-working')).toHaveText('Total 400 tickets. Strides L ÷ tickets: A 10000 ÷ 100 = 100; B 10000 ÷ 50 = 200; C 10000 ÷ 250 = 40. Along the way stride scheduling was never more than 1.25 quanta from any fair share; the lottery strayed up to 1.5.');
  await expect(page.getByTestId('lab-note')).toHaveText('Quantum 1: passes A 0, B 0, C 0. A has the smallest (a tie, so the first listed) and runs; its pass becomes 100. Lottery draws ticket 4, held by A (0–99).');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Quantum 2: passes A 100, B 0, C 0. B has the smallest (a tie, so the first listed) and runs; its pass becomes 200. Lottery draws ticket 24, held by A (0–99).');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Quantum 3: passes A 100, B 200, C 0. C has the smallest and runs; its pass becomes 40. Lottery draws ticket 390, held by C (150–399).');
  await expect(page.getByTestId('sp-table')).toContainText('150–399');
  await expect(page.getByTestId('sp-shares')).toContainText('62.5%');
  await both(page, '/lab/stride three jobs', findings);

  await page.getByTestId('sp-example-2').click();
  await expect(page.getByTestId('sp-answer')).toHaveText('Over 28 quanta the fair shares are W 12, X 8, Y 4, Z 4. Stride scheduling gives W 12, X 8, Y 4, Z 4 (at most 0 off at the end); lottery with seed 11 gives W 9, X 14, Y 5, Z 0 (at most 6 off).');

  await page.getByTestId('sp-example-3').click();
  await expect(page.getByTestId('sp-answer')).toHaveText('Over 200 quanta the fair shares are Small 20, Big 180. Stride scheduling gives Small 20, Big 180 (at most 0 off at the end); lottery with seed 42 gives Small 18, Big 182 (at most 2 off).');
  await both(page, '/lab/stride 200 quanta', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('sp-big').fill('50');
  await expect(page.getByTestId('sp-error')).toHaveText('L must be at least the largest ticket count (90), so every stride is 1 or more. Showing the last answer that worked.');
  await expect(page.getByTestId('sp-answer')).toContainText('Over 200 quanta');
  await page.getByTestId('sp-example-0').click();
  await page.getByTestId('sp-procs').fill('A 100\nB 50\nA 250');
  await expect(page.getByTestId('sp-error')).toContainText('The name A is used twice.');
  await expect(page.getByTestId('sp-answer')).toContainText('Over 16 quanta the fair shares are A 4, B 2, C 10.');
  await page.getByTestId('sp-procs').fill('A 100\nB 50\nC 250');
  await page.getByTestId('sp-seed').fill('8');
  await expect(page.getByTestId('sp-error')).toHaveCount(0);
  await expect(page.getByTestId('sp-answer')).toHaveText('Over 16 quanta the fair shares are A 4, B 2, C 10. Stride scheduling gives A 4, B 2, C 10 (at most 0 off at the end); lottery with seed 8 gives A 6, B 1, C 9 (at most 2 off).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=stride&seed=7');
  const set = practiceSet(7, 5, ['stride']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Stride and lottery scheduling');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
