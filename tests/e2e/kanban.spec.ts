import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The cumulative flow lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Cumulative flow lab: WIP, throughput, Little’s law, lead times, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('kanban');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 414');
  await page.getByTestId('lab-cumulative').click();
  await expect(page).toHaveURL(/\/lab\/kanban$/);

  await expect(page.getByTestId('kb-answer')).toHaveText("Average WIP 4 items and throughput 2 items/day give an average lead time of 2 days by Little's law. Arrivals and departures roughly balance, so the board is stable.");
  await expect(page.getByTestId('kb-line-3')).toHaveText("Little's law: lead time W = L ÷ λ = 4 ÷ 2 = 2 days.");
  await expect(page.getByTestId('lab-note')).toHaveText('Day 0: 4 started, 0 finished, WIP 4.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Day 1: 6 started, 2 finished, WIP 4. Finished today: items 1 (at least 1 d), 2 (at least 1 d).');
  await both(page, '/lab/kanban steady', findings);

  await page.getByTestId('kb-example-2').click();
  await expect(page.getByTestId('kb-answer')).toHaveText("Average WIP 3.273 items and throughput 1.6 items/day give an average lead time of 2.045 days by Little's law. Work finishes faster than it arrives, so WIP is draining.");
  await expect(page.getByTestId('kb-line-4')).toHaveText('Read off the chart (first in, first out): 13 items started and finished in the period, average lead 2.308 days.');
  await expect(page.getByTestId('kb-peak')).toHaveText('Highest WIP: 4 on day 1. Arrivals 1.3 a day against 1.6 finished a day.');
  await both(page, '/lab/kanban sprint', findings);

  await page.getByTestId('kb-example-1').click();
  await expect(page.getByTestId('kb-answer')).toHaveText("Average WIP 5 items and throughput 1 item/day give an average lead time of 5 days by Little's law. Work is arriving faster than it finishes, so WIP and lead times will keep growing: limit WIP or stop starting.");

  // Mistakes keep the last answer.
  await page.getByTestId('kb-finished').fill('0 4 2 3 4 5');
  await expect(page.getByTestId('kb-error')).toContainText('Items finished are running totals, so they cannot fall: day 2 has 2 after 4.');
  await expect(page.getByTestId('kb-answer')).toContainText('Average WIP 5 items');
  await page.getByTestId('kb-finished').fill('0 3 6 9 12 15');
  await expect(page.getByTestId('kb-error')).toHaveCount(0);
  await expect(page.getByTestId('kb-answer')).toContainText('Average WIP 0 items');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=kanban&seed=7');
  const set = practiceSet(7, 5, ['kanban']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Cumulative flow and Little’s law');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
