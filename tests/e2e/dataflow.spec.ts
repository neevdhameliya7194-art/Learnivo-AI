import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The data-flow testing lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Data-flow testing lab: du-pairs, all-defs and all-uses coverage, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('du-pairs');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 535');
  await page.getByTestId('lab-data-flow').click();
  await expect(page).toHaveURL(/\/lab\/dataflow$/);

  await expect(page.getByTestId('df-answer')).toHaveText('2 test paths: all-defs 100% (5 of 5 definitions), all-c-uses 62.5% (5 of 8), all-p-uses 83.3% (5 of 6) and all-uses 71.4% (10 of 14 du-pairs).');
  await expect(page.getByTestId('df-missing')).toHaveText('Not covered yet: s: (4, 4); i: (5, 4); i: (5, 5); i: (5, 3→4).');
  await expect(page.getByTestId('lab-note')).toHaveText('Path 1: 1 → 2 → 3 → 6 covers 3 du-pairs: n: (1, 3→6); s: (2, 6); i: (2, 3→6).');
  await expect(page.getByTestId('df-pairs-title')).toHaveText('du-pairs of s: 4');
  await expect(page.getByTestId('df-defs')).toHaveText('Definitions: n at 1 ✓, s at 2 ✓, s at 4 ✓, i at 2 ✓, i at 5 ✓.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Path 2: 1 → 2 → 3 → 4 → 5 → 3 → 6 covers 8 du-pairs: n: (1, 3→4); n: (1, 3→6); s: (2, 4); s: (4, 6); i: (2, 4); i: (2, 5); i: (2, 3→4); i: (5, 3→6).');
  await page.getByTestId('df-var-i').click();
  await expect(page.getByTestId('df-pairs-title')).toHaveText('du-pairs of i: 8');
  await expect(page.getByTestId('df-pairs')).toContainText('i: (5, 5)');
  await both(page, '/lab/dataflow sum', findings);

  await page.getByTestId('df-example-1').click();
  await expect(page.getByTestId('df-answer')).toHaveText('2 test paths: all-defs 100% (5 of 5 definitions), all-c-uses 100% (8 of 8), all-p-uses 100% (6 of 6) and all-uses 100% (14 of 14 du-pairs).');
  await expect(page.getByTestId('df-missing')).toHaveText('Every du-pair is covered, so all-uses coverage is complete.');

  await page.getByTestId('df-example-2').click();
  await expect(page.getByTestId('df-answer')).toHaveText('2 test paths: all-defs 100% (5 of 5 definitions), all-c-uses 71.4% (5 of 7), all-p-uses 75% (6 of 8) and all-uses 73.3% (11 of 15 du-pairs).');
  await expect(page.getByTestId('df-missing')).toHaveText('Not covered yet: m: (3, 6); m: (3, 5→6); m: (4, 7); m: (4, 5→7).');
  await page.getByTestId('df-var-m').click();
  await expect(page.getByTestId('df-pairs-title')).toHaveText('du-pairs of m: 9');
  await both(page, '/lab/dataflow max', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('df-paths').fill('1 2 3 5 7; 1 2 5 7');
  await expect(page.getByTestId('df-error')).toHaveText('Path 2 goes from 2 to 5, but there is no edge 2 → 5. Showing the last answer that worked.');
  await expect(page.getByTestId('df-answer')).toContainText('all-uses 73.3% (11 of 15 du-pairs)');
  await page.getByTestId('df-paths').fill('1 2 3 5 7; 1 2 4 5 6 7; 1 2 3 5 6 7; 1 2 4 5 7');
  await expect(page.getByTestId('df-error')).toHaveCount(0);
  await expect(page.getByTestId('df-answer')).toHaveText('4 test paths: all-defs 100% (5 of 5 definitions), all-c-uses 100% (7 of 7), all-p-uses 100% (8 of 8) and all-uses 100% (15 of 15 du-pairs).');

  await page.getByTestId('df-example-3').click();
  await expect(page.getByTestId('df-answer')).toHaveText('1 test path: all-defs 100% (6 of 6 definitions), all-c-uses 70% (7 of 10), all-p-uses 62.5% (5 of 8) and all-uses 66.7% (12 of 18 du-pairs).');
  await both(page, '/lab/dataflow power', findings);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=dataflow&seed=7');
  const set = practiceSet(7, 5, ['dataflow']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Data-flow testing (du-pairs)');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
