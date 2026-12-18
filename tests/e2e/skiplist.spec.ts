import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The skip list lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Skip list lab: search path, update array, insertion, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('towers');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 364');
  await page.getByTestId('lab-skip').click();
  await expect(page).toHaveURL(/\/lab\/skiplist$/);

  await expect(page.getByTestId('sk-answer')).toHaveText('19 found with 6 key comparisons; a scan of level 1 alone needs 7.');
  await expect(page.getByTestId('sk-update')).toHaveText('update[ ] (last node on each level, top first): L4 6, L3 6, L2 17, L1 17');
  await expect(page.getByTestId('lab-note')).toHaveText('1. Level 4: 6 < 19, so move right to 6.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('2. Level 4: after 6 comes NIL (the end), so go down to level 3.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('7. Level 1: the next key is 19 = 19: found.');
  await expect(page.getByTestId('sk-table')).toContainText('found');
  await both(page, '/lab/skiplist find', findings);

  await page.getByTestId('sk-example-1').click();
  await expect(page.getByTestId('sk-answer')).toHaveText('20 is not in the list (7 key comparisons). Inserting it with height 3 links it in at level 1 after 19, level 2 after 17, level 3 after 6.');
  await both(page, '/lab/skiplist insert', findings);

  await page.getByTestId('sk-example-2').click();
  await expect(page.getByTestId('sk-answer')).toHaveText(
    '5 is not in the list (3 key comparisons). Inserting it with height 5 links it in at level 1 after the head, level 2 after the head, level 3 after the head, level 4 after the head, level 5 after the head.',
  );

  // Mistakes keep the last answer.
  await page.getByTestId('sk-keys').fill('3 5 3:2');
  await expect(page.getByTestId('sk-error')).toContainText('Key 3 appears twice. A skip list holds each key once.');
  await expect(page.getByTestId('sk-answer')).toContainText('5 is not in the list (3 key comparisons)');
  await page.getByTestId('sk-keys').fill('1:1 2:2');
  await expect(page.getByTestId('sk-error')).toHaveCount(0);
  await expect(page.getByTestId('sk-answer')).toHaveText(
    '5 is not in the list (1 key comparison). Inserting it with height 5 links it in at level 1 after 2, level 2 after 2, level 3 after the head, level 4 after the head, level 5 after the head.',
  );

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=skiplist&seed=7');
  const set = practiceSet(7, 5, ['skiplist']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Skip list search');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
