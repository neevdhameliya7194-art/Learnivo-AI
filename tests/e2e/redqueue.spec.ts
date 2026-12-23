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

test('RED lab: average, thresholds, drops, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('early detection');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 659');
  await page.getByTestId('lab-red').click();
  await expect(page).toHaveURL(/\/lab\/redqueue$/);

  await expect(page.getByTestId('rq-answer')).toHaveText('3 of 14 packets dropped: 3 early (packets 7, 12 and 14). The average queue ends at 9.981.');
  await expect(page.getByTestId('lab-note')).toHaveText('Packet 1 finds 3 in the queue. Average: 0.75 × 3 + 0.25 × 3 = 3. That is below 5: accept.');
  for (let i = 0; i < 6; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Packet 7 finds 14 in the queue. Average: 0.75 × 8.279 + 0.25 × 14 = 9.709. Between the thresholds: p_b = 0.09419, count = 3, p_a = 0.1313. Random number 0.08 is less: drop.');
  await expect(page.getByTestId('rq-table')).toContainText('drop');
  await both(page, '/lab/redqueue builds up', findings);

  // A short burst passes with a long memory, but not without one.
  await page.getByTestId('rq-example-1').click();
  await expect(page.getByTestId('rq-answer')).toHaveText('None of the 10 packets is dropped. The average queue ends at 4.428.');
  await page.getByTestId('rq-example-3').click();
  await expect(page.getByTestId('rq-answer')).toHaveText('3 of 10 packets dropped: 3 because the average reached 15 (packets 3, 4 and 5). The average queue ends at 2.');
  await page.getByTestId('rq-example-2').click();
  await expect(page.getByTestId('rq-answer')).toContainText('7 of 10 packets dropped');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toContainText('That is 15 or more: drop every packet.');
  await both(page, '/lab/redqueue overload', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('rq-max').fill('4');
  await expect(page.getByTestId('rq-error')).toHaveText('The thresholds need 0 < min < max ≤ 1000. Showing the last answer that worked.');
  await expect(page.getByTestId('rq-answer')).toContainText('7 of 10 packets dropped');
  await page.getByTestId('rq-max').fill('30');
  await expect(page.getByTestId('rq-error')).toHaveCount(0);
  await expect(page.getByTestId('rq-answer')).not.toContainText('7 of 10 packets dropped');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=redqueue&seed=7');
  const set = practiceSet(7, 5, ['redqueue']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('RED queue');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
