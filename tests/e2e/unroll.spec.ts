import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The loop unrolling lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Loop unrolling lab: stalls, schedules, left-over elements, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('unrolling');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 829');
  await page.getByTestId('lab-loop').click();
  await expect(page).toHaveURL(/\/lab\/unroll$/);

  await expect(page.getByTestId('ur-answer')).toHaveText('Unrolled 4 times and scheduled, one pass takes 14 cycles for 4 elements: 3.5 per element, against 9 as written and 7 with scheduling only. For 1000 elements: 3500 cycles instead of 9000, 2.571 times faster.');
  await expect(page.getByTestId('ur-passes')).toHaveText('1000 ÷ 4 = 250 passes, nothing left over. The pass needs 9 floating-point registers.');
  await expect(page.getByTestId('ur-count')).toHaveText('14 cycles = 14 instructions + 0 stalls.');
  await expect(page.getByTestId('ur-code')).toContainText('10  fsd f4,32(x1)');
  await both(page, '/lab/unroll scheduled', findings);

  // Unrolling alone keeps every stall.
  await page.getByTestId('ur-view-unrolled').click();
  await expect(page.getByTestId('ur-count')).toHaveText('27 cycles = 14 instructions + 13 stalls.');
  await page.getByTestId('ur-view-plain').click();
  await expect(page.getByTestId('ur-count')).toHaveText('9 cycles = 5 instructions + 4 stalls.');
  await both(page, '/lab/unroll as written', findings);

  await page.getByTestId('ur-example-2').click();
  await expect(page.getByTestId('ur-passes')).toHaveText('101 ÷ 2 = 50 passes and 1 element left over, run one at a time in the ordinary loop. The pass needs 5 floating-point registers.');
  await expect(page.getByTestId('ur-answer')).toContainText('For 101 elements: 407 cycles instead of 909, 2.233 times faster.');

  await page.getByTestId('ur-example-1').click();
  await expect(page.getByTestId('ur-view-both')).toHaveCount(0);
  await expect(page.getByTestId('ur-answer')).toHaveText('As written, the loop takes 9 cycles per element; reordering the same five instructions brings it to 7. For 1000 elements: 7000 cycles instead of 9000, 1.286 times faster.');
  await both(page, '/lab/unroll one copy', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ur-factor').fill('9');
  await expect(page.getByTestId('ur-error')).toHaveText('Unroll 1 to 8 times (1 means the loop is left as it is). Showing the last answer that worked.');
  await expect(page.getByTestId('ur-answer')).toContainText('As written, the loop takes 9 cycles');
  await page.getByTestId('ur-factor').fill('2');
  await expect(page.getByTestId('ur-error')).toHaveCount(0);
  await expect(page.getByTestId('ur-answer')).toContainText('one pass takes 8 cycles for 2 elements: 4 per element');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=unroll&seed=7');
  const set = practiceSet(7, 5, ['unroll']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Loop unrolling');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
