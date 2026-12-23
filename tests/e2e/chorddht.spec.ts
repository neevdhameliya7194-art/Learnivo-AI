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

test('Chord lab: fingers, hops, round the ring, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('finger table');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 571');
  await page.getByTestId('lab-chord').click();
  await expect(page).toHaveURL(/\/lab\/chorddht$/);

  await expect(page.getByTestId('ch-answer')).toHaveText('Node 56 holds key 54, found in 3 hops: 8 → 42 → 51 → 56.');
  await expect(page.getByTestId('lab-note')).toHaveText('Node 8: key 54 lies beyond the next node, 14. The farthest finger that still comes before the key is row 5, node 42. Jump there.');
  await expect(page.getByTestId('ch-line').nth(4)).toHaveText('Going from each node only to the next one would take 8 hops.');
  await both(page, '/lab/chorddht first', findings);
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Node 56 holds key 54. The lookup is over after 3 hops.');
  await both(page, '/lab/chorddht last', findings);

  await page.getByTestId('ch-example-1').click();
  await expect(page.getByTestId('ch-answer')).toHaveText('Node 14 holds key 10, found in 3 hops: 42 → 1 → 8 → 14.');
  await page.getByTestId('ch-example-3').click();
  await expect(page.getByTestId('ch-answer')).toHaveText('Node 15 holds key 15, found in 4 hops: 0 → 8 → 12 → 14 → 15.');
  await page.getByTestId('ch-example-4').click();
  await expect(page.getByTestId('ch-answer')).toHaveText('Node 9 holds key 7 itself, so no message is sent.');

  // Mistakes keep the last answer.
  await page.getByTestId('ch-start').fill('10');
  await expect(page.getByTestId('ch-error')).toHaveText('The lookup must start at one of the nodes. Showing the last answer that worked.');
  await expect(page.getByTestId('ch-answer')).toContainText('Node 9 holds key 7');
  await page.getByTestId('ch-start').fill('27');
  await expect(page.getByTestId('ch-error')).toHaveCount(0);
  await expect(page.getByTestId('ch-answer')).toHaveText('Node 9 holds key 7, found in 2 hops: 27 → 4 → 9.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=chorddht&seed=7');
  const set = practiceSet(7, 5, ['chorddht']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Chord lookup');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
