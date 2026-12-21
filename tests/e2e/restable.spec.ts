import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The reservation table lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Reservation table lab: collision vector, state diagram, MAL, schedule, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('reservation');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 472');
  await page.getByTestId('lab-reservation').click();
  await expect(page).toHaveURL(/\/lab\/restable$/);

  await expect(page.getByTestId('rt-answer')).toHaveText('Forbidden latencies 2, 4, 5 and 7, so the collision vector is 1011010. The best cycle (3) gives a minimum average latency (MAL) of 3: one new task every 3 cycles on average.');
  await expect(page.getByTestId('rt-bounds')).toHaveText('Bounds: the busiest stage is used 3 times, so MAL ≥ 3; a greedy cycle never averages more than 5 (ones in the collision vector + 1). Throughput 0.3333 tasks per cycle.');
  await expect(page.getByTestId('rt-greedy')).toHaveText('Greedy cycles (always the smallest allowed latency): (1, 8) averaging 4.5; (3) averaging 3. From the start, greedy settles into (1, 8).');
  await expect(page.getByTestId('lab-note')).toHaveText('A enters at time 0. The state is the collision vector 1011010: latencies 1, 3 and 6 are allowed next, or any of 8 or more.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('B enters 3 cycles after A, at time 3. 1011010 shifted right 3 gives 0001011; OR with 1011010 gives 1011011.');
  await expect(page.getByTestId('rt-states')).toContainText('1111111');
  await expect(page.getByTestId('rt-states')).toContainText('8+→1011010');
  await expect(page.getByTestId('rt-collisions')).toHaveText('No stage is ever wanted by two tasks at once: the schedule 0, 3, 6, 9 is collision-free.');
  await both(page, '/lab/restable textbook table', findings);

  await page.getByTestId('rt-example-2').click();
  await expect(page.getByTestId('rt-answer')).toHaveText('Forbidden latency 2, so the collision vector is 10. The best cycle (1, 3) gives a minimum average latency (MAL) of 2: one new task every 2 cycles on average.');
  await expect(page.getByTestId('rt-collisions')).toHaveText('No stage is ever wanted by two tasks at once: the schedule 0, 1, 4, 5, 8 is collision-free.');
  await both(page, '/lab/restable forbidden 2 only', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('rt-table').fill('X.Y');
  await expect(page.getByTestId('rt-error')).toContainText('"Y" is not allowed in a row.');
  await expect(page.getByTestId('rt-answer')).toContainText('The best cycle (1, 3)');
  await page.getByTestId('rt-table').fill('XX..; ..XX');
  await expect(page.getByTestId('rt-error')).toHaveCount(0);
  await expect(page.getByTestId('rt-answer')).toHaveText('Forbidden latency 1, so the collision vector is 1. The best cycle (2) gives a minimum average latency (MAL) of 2: one new task every 2 cycles on average.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=restable&seed=7');
  const set = practiceSet(7, 5, ['restable']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Reservation tables and MAL');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
