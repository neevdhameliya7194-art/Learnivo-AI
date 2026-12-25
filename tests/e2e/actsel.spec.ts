import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The activity selection lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Activity selection lab: greedy steps, other rules, rooms, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('interval scheduling');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 714');
  await page.getByTestId('lab-activity').click();
  await expect(page).toHaveURL(/\/lab\/actsel$/);

  await expect(page.getByTestId('as-answer')).toHaveText('One room can hold at most 4 of the 11 activities: a1, a4, a8, a11. Holding all of them needs 6 rooms.');
  await expect(page.getByTestId('lab-note')).toHaveText('a1 (1 to 4) finishes first of all, so take it. The room is free again at 4.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('a2 (3 to 5) starts at 3, but a1 keeps the room until 4: skip it.');
  await expect(page.getByTestId('as-others')).toHaveText('Earliest start takes a3, a7, a11. Shortest first takes a2, a4, a8, a11.');
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/actsel eleven', findings);
  await page.getByTestId('as-example-1').click();
  await expect(page.getByTestId('as-answer')).toHaveText('One room can hold at most 3 of the 4 activities: B, C, D. Holding all of them needs 2 rooms.');
  await expect(page.getByTestId('as-rooms')).toHaveText('Room 1: Long. Room 2: B, C, D.');
  await expect(page.getByTestId('as-others')).toContainText('Earliest start takes Long.');
  await both(page, '/lab/actsel earliest start', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('as-items').fill('A:5-2');
  await expect(page.getByTestId('as-error')).toContainText('A must finish after it starts.');
  await expect(page.getByTestId('as-answer')).toContainText('B, C, D');
  await page.getByTestId('as-items').fill('A:1-2 B:2-3');
  await expect(page.getByTestId('as-error')).toHaveCount(0);
  await expect(page.getByTestId('as-answer')).toHaveText('One room can hold at most 2 of the 2 activities: A, B. Holding all of them needs 1 room.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=actsel&seed=7');
  const set = practiceSet(7, 5, ['actsel']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Activity selection');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
