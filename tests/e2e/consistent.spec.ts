import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The consistent hashing lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Consistent hashing lab: removing and adding servers, moved keys, load, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('hash ring');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 141');
  await page.getByTestId('lab-consistent').click();
  await expect(page).toHaveURL(/\/lab\/consistent$/);

  await expect(page.getByTestId('ch-answer')).toHaveText('Removing C moves 3 of 20 keys on the ring; hash mod N would move 17.');
  await expect(page.getByTestId('ch-moved')).toHaveText('Moved: erin (C → D), frank (C → D), trent (C → D).');
  await expect(page.getByTestId('ch-load')).toContainText('B');
  await both(page, '/lab/consistent remove', findings);

  await page.getByTestId('ch-example-1').click();
  await expect(page.getByTestId('ch-answer')).toHaveText('Adding E moves 2 of 20 keys on the ring; hash mod N would move 17.');
  await expect(page.getByTestId('ch-moved')).toHaveText('Moved: bob (D → E), victor (D → E).');
  await page.getByTestId('ch-example-2').click();
  await expect(page.getByTestId('ch-answer')).toHaveText('Removing C moves 5 of 20 keys on the ring; hash mod N would move 17.');
  await both(page, '/lab/consistent one point', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ch-change').fill('Z');
  await expect(page.getByTestId('ch-error')).toContainText('There is no server "Z" to remove. The servers are A, B, C, D.');
  await expect(page.getByTestId('ch-answer')).toContainText('moves 5 of 20 keys');
  await page.getByTestId('ch-add').click();
  await expect(page.getByTestId('ch-error')).toHaveCount(0);
  await expect(page.getByTestId('ch-answer')).toContainText('Adding Z moves');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=consistent&seed=7');
  const set = practiceSet(7, 5, ['consistent']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Consistent hashing');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
