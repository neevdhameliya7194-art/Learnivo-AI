import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The path-vector lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Path-vector routing lab: path exploration, a new link, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('bgp');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 458');
  await page.getByTestId('lab-path-vector').click();
  await expect(page).toHaveURL(/\/lab\/pathvector$/);

  await expect(page.getByTestId('pv-answer')).toHaveText(
    'After the link O–A fails, the AS paths to O settle in 4 rounds with 8 path changes: A, B, C, D end with no route. Path exploration: C’s path changed 3 times (C A O → C B A O → C D B A O → none). Loop detection rejected 16 advertisements. A short forwarding loop existed in 1 round.',
  );
  await expect(page.getByTestId('pv-compare')).toHaveText('From scratch the paths settled in 3 rounds. Hop-count distance vector (RIP, infinity 16) needs 15 rounds for the same change.');
  await expect(page.getByTestId('lab-note')).toHaveText('AS paths to O have settled. Now the link O–A fails.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Round 2: B → B C A O, C → C B A O. 3 advertisements rejected for containing the receiver. Forwarding loop: B, C.');
  await expect(page.getByTestId('pv-table')).toContainText('C D B A O');
  await both(page, '/lab/pathvector exploration', findings);

  await page.getByTestId('pv-example-3').click();
  await expect(page.getByTestId('pv-answer')).toHaveText('After a new link A–E comes up, the AS paths to A settle in 2 rounds with 2 path changes: every AS still has a route. Loop detection rejected 5 advertisements.');
  await expect(page.getByTestId('pv-compare')).toHaveText('From scratch the paths settled in 4 rounds. Hop-count distance vector (RIP, infinity 16) needs 2 rounds for the same change.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Round 2: D → D E A. 2 advertisements rejected for containing the receiver.');
  await both(page, '/lab/pathvector new link', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('pv-change').fill('A C add');
  await expect(page.getByTestId('pv-answer')).toContainText('a new link A–C comes up');
  await page.getByTestId('pv-change').fill('A Z add');
  await expect(page.getByTestId('pv-error')).toHaveText('A new link must join two ASes already listed; Z is not one of them. Showing the last answer that worked.');
  await expect(page.getByTestId('pv-answer')).toContainText('a new link A–C comes up');
  await page.getByTestId('pv-change').fill('A B fail');
  await expect(page.getByTestId('pv-error')).toHaveCount(0);
  await expect(page.getByTestId('pv-answer')).toHaveText('After the link A–B fails, the AS paths to A settle in 4 rounds with 4 path changes: B, C, D, E end with no route. Loop detection rejected 9 advertisements.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=pathvec&seed=7');
  const set = practiceSet(7, 5, ['pathvec']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Path-vector routing');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
