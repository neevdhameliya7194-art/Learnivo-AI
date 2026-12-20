import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The multilevel feedback queue lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('MLFQ lab: demotion, preemption, idle-free Gantt chart, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('feedback queue');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 431');
  await page.getByTestId('lab-multilevel').click();
  await expect(page).toHaveURL(/\/lab\/mlfq$/);

  // Q0 q = 8, Q1 q = 16, Q2 FCFS: P3 sinks to the bottom queue.
  await expect(page.getByTestId('mlfq-answer')).toHaveText('Average waiting 14, turnaround 32.67, response 5.333; all done at 56. 3 demotions, 0 preemptions; P3 sank to Q2.');
  await expect(page.getByTestId('mlfq-gantt')).toContainText('quantum used: down a queue');
  await expect(page.getByTestId('mlfq-times')).toContainText('Q2');
  await expect(page.getByTestId('mlfq-avg')).toHaveText('Turnaround = done − arrival; waiting = turnaround − burst; response = first run − arrival. Averages: waiting 14, turnaround 32.67, response 5.333.');
  await both(page, '/lab/mlfq two queues', findings);

  await page.getByTestId('mlfq-example-1').click();
  await expect(page.getByTestId('mlfq-answer')).toHaveText('Average waiting 1.5, turnaround 9, response 0; all done at 15. 1 demotion, 1 preemption; P1 sank to Q1.');
  await expect(page.getByTestId('mlfq-gantt')).toContainText('preempted by a higher queue');
  await page.getByTestId('mlfq-example-3').click();
  await expect(page.getByTestId('mlfq-answer')).toHaveText('Average waiting 11.4, turnaround 19.4, response 0.4; all done at 40. 7 demotions, 1 preemption; P3 sank to Q3.');
  await both(page, '/lab/mlfq four queues', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('mlfq-bursts').fill('7, 3, 18, 2');
  await expect(page.getByTestId('mlfq-error')).toHaveText('Give one burst time for each of the 5 arrival times. Showing the last answer that worked.');
  await expect(page.getByTestId('mlfq-answer')).toContainText('P3 sank to Q3.');
  await page.getByTestId('mlfq-quanta').fill('2, 4, 8, 16');
  await page.getByTestId('mlfq-bursts').fill('7, 3, 18, 2, 10');
  await expect(page.getByTestId('mlfq-error')).toContainText('Use 1 to 3 round-robin queues');
  await page.getByTestId('mlfq-arrivals').fill('0, 0, 0, 0');
  await page.getByTestId('mlfq-bursts').fill('3, 9, 5, 12');
  await page.getByTestId('mlfq-quanta').fill('4');
  await expect(page.getByTestId('mlfq-error')).toHaveCount(0);
  await expect(page.getByTestId('mlfq-answer')).toHaveText('Average waiting 11, turnaround 18.25, response 5.25; all done at 29. 3 demotions, 0 preemptions; P2 sank to Q1.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=mlfq&seed=7');
  const set = practiceSet(7, 5, ['mlfq']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Multilevel feedback queue');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
