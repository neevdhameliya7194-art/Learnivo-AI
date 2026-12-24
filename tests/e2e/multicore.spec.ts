import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The multicore speedup lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Multicore lab: Amdahl speedup and ceiling, efficiency, Gustafson, table, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('gustafson');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 706');
  await page.getByTestId('lab-multicore').click();
  await expect(page).toHaveURL(/\/lab\/multicore$/);

  await expect(page.getByTestId('mc-answer')).toHaveText('With 90% of the work parallel on 8 processors, Amdahl’s law gives a speedup of 4.706 (efficiency 58.82%), and no number of processors can pass 10. For a job that grows with the machine, Gustafson’s law gives a scaled speedup of 7.3.');
  await expect(page.getByTestId('mc-step-0')).toHaveText('Parallel part p = 0.9, so the serial part is 1 − 0.9 = 0.1');
  await expect(page.getByTestId('mc-step-1')).toHaveText('Amdahl: speedup = 1 / (0.1 + 0.9 / 8) = 1 / 0.2125 = 4.706');
  await expect(page.getByTestId('mc-step-2')).toHaveText('Efficiency = speedup / processors = 4.706 / 8 = 58.82%');
  await expect(page.getByTestId('mc-step-3')).toHaveText('Limit with endless processors = 1 / serial part = 1 / 0.1 = 10');
  await expect(page.getByTestId('mc-step-4')).toHaveText('Gustafson: scaled speedup = 0.1 + 0.9 × 8 = 7.3');
  await expect(page.getByTestId('mc-step-5')).toHaveText('Half of the limit (5) is reached with p / (1 − p) = 9 processors');
  await expect(page.getByTestId('mc-table')).toContainText('9.913');
  await both(page, '/lab/multicore textbook', findings);

  await page.getByTestId('mc-example-1').click();
  await expect(page.getByTestId('mc-answer')).toHaveText('With 50% of the work parallel on 4 processors, Amdahl’s law gives a speedup of 1.6 (efficiency 40%), and no number of processors can pass 2. For a job that grows with the machine, Gustafson’s law gives a scaled speedup of 2.5.');

  await page.getByTestId('mc-example-2').click();
  await expect(page.getByTestId('mc-answer')).toHaveText('With 95% of the work parallel on 64 processors, Amdahl’s law gives a speedup of 15.42 (efficiency 24.1%), and no number of processors can pass 20. For a job that grows with the machine, Gustafson’s law gives a scaled speedup of 60.85.');
  await expect(page.getByTestId('mc-step-5')).toHaveText('Half of the limit (10) is reached with p / (1 − p) = 19 processors');
  await both(page, '/lab/multicore 95 percent', findings);

  await page.getByTestId('mc-example-3').click();
  await expect(page.getByTestId('mc-answer')).toHaveText('With 100% of the work parallel on 16 processors, Amdahl’s law gives a speedup of 16 (efficiency 100%), and there is no ceiling because nothing is serial. For a job that grows with the machine, Gustafson’s law gives a scaled speedup of 16.');
  await expect(page.getByTestId('mc-step-3')).toHaveText('Nothing is serial, so the speedup has no limit: it equals the number of processors');
  await expect(page.getByTestId('mc-step-5')).toHaveCount(0);
  await both(page, '/lab/multicore all parallel', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('mc-example-0').click();
  await page.getByTestId('mc-percent').fill('120');
  await expect(page.getByTestId('mc-error')).toHaveText('Type the parallel part as a percentage from 0 to 100, such as 90. Showing the last answer that worked.');
  await expect(page.getByTestId('mc-answer')).toContainText('gives a speedup of 4.706');
  await page.getByTestId('mc-percent').fill('90');
  await expect(page.getByTestId('mc-error')).toHaveCount(0);
  await page.getByTestId('mc-processors').fill('0');
  await expect(page.getByTestId('mc-error')).toHaveText('Type the number of processors as a whole number from 1 to 1024. Showing the last answer that worked.');
  await expect(page.getByTestId('mc-answer')).toContainText('on 8 processors');
  await page.getByTestId('mc-processors').fill('1');
  await expect(page.getByTestId('mc-answer')).toContainText('on 1 processor, Amdahl’s law gives a speedup of 1 (efficiency 100%)');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=multicore&seed=7');
  const set = practiceSet(7, 5, ['multicore']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Multicore speedup: Amdahl and Gustafson');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
