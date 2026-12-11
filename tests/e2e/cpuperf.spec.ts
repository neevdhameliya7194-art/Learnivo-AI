import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The CPU performance lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('CPU performance lab: instruction mixes, CPU time, MIPS, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('mips');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 144');
  await page.getByTestId('lab-performance').click();
  await expect(page).toHaveURL(/\/lab\/cpuperf$/);

  await expect(page.getByTestId('perf-answer')).toHaveText('CPI 1.7, CPU time 850 ms');
  await expect(page.getByTestId('perf-cpi')).toHaveText('Average CPI = Σ (share × CPI) = 0.5 × 1 + 0.2 × 2 + 0.1 × 2 + 0.2 × 3 = 1.7');
  await expect(page.getByTestId('perf-cycle')).toHaveText('Clock cycle time = 1/clock rate = 1/(2 GHz) = 0.5 ns');
  await expect(page.getByTestId('perf-time')).toHaveText('CPU time = instructions × CPI × cycle time = 1000 × 10⁶ × 1.7 × 0.5 ns = 850 ms');
  await expect(page.getByTestId('perf-mips')).toHaveText('MIPS rating = clock rate/(CPI × 10⁶) = 2000 MHz/1.7 = 1176.5 MIPS');
  await expect(page.getByTestId('perf-biggest')).toHaveText('Branch instructions are only 20% of the mix but take 35.294% of the time, the largest share, so speeding them up helps most.');
  await expect(page.getByTestId('perf-table')).toContainText('29.412%');
  await both(page, '/lab/cpuperf four classes', findings);

  await page.getByTestId('perf-example-1').click();
  await expect(page.getByTestId('perf-cpi')).toHaveText('Average CPI = Σ (share × CPI) = 0.25 × 4 + 0.75 × 1.33 = 1.9975');
  await expect(page.getByTestId('perf-biggest')).toContainText('Floating point instructions are only 25% of the mix but take 50.063% of the time');
  await page.getByTestId('perf-example-2').click();
  await expect(page.getByTestId('perf-answer')).toHaveText('CPI 2.5, CPU time 1.25 s');
  await expect(page.getByTestId('perf-cpi')).toHaveText('Average CPI = 2.5 (there is only one class)');
  await expect(page.getByTestId('perf-biggest')).toHaveText('All the time goes to All instructions.');

  // Doubling the clock rate halves the time.
  await page.getByTestId('perf-ghz').fill('8');
  await expect(page.getByTestId('perf-answer')).toHaveText('CPI 2.5, CPU time 625 ms');

  // Mistakes keep the last answer.
  await page.getByTestId('perf-mix').fill('ALU 50 1\nLoad 40 2');
  await expect(page.getByTestId('perf-error')).toContainText('The shares add up to 90%, not 100%.');
  await expect(page.getByTestId('perf-answer')).toHaveText('CPI 2.5, CPU time 625 ms');
  await page.getByTestId('perf-mix').fill('ALU 50');
  await expect(page.getByTestId('perf-error')).toContainText('"ALU 50" is not a class.');
  await page.getByTestId('perf-mix').fill('ALU 60 2\nMemory 40 1');
  await page.getByTestId('perf-ghz').fill('0');
  await expect(page.getByTestId('perf-error')).toContainText('Type the clock rate in GHz as a positive number, like 2.');
  await page.getByTestId('perf-ghz').fill('1');
  await page.getByTestId('perf-count').fill('5');
  await expect(page.getByTestId('perf-error')).toHaveCount(0);
  await expect(page.getByTestId('perf-answer')).toHaveText('CPI 1.6, CPU time 8 ms');
  await expect(page.getByTestId('perf-biggest')).toHaveText('ALU instructions take the largest share of the time, 75%, so speeding them up helps most.');
  await both(page, '/lab/cpuperf two classes', findings);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=cpuperf&seed=7');
  const set = practiceSet(7, 5, ['cpuperf']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('CPI and CPU time');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
