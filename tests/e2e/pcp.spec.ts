import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Post correspondence lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Post correspondence lab: shortest match, proof of none, bounded search, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('dominoes');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 414');
  await page.getByTestId('lab-post').click();
  await expect(page).toHaveURL(/\/lab\/pcp$/);

  await expect(page.getByTestId('pc-answer')).toHaveText('A match with 5 dominoes: 2 1 3 2 4. Both rows read abcaaabc.');
  await expect(page.getByTestId('pc-starters')).toHaveText('Dominoes that can start (one side begins the other): 2.');
  await expect(page.getByTestId('lab-note')).toHaveText('1. Domino 2 (a/ab): the bottom row is ahead by "b".');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('2. Domino 1 (b/ca): the bottom row is ahead by "ca".');
  await expect(page.getByTestId('pc-explored')).toContainText('5 different overhangs explored.');
  await both(page, '/lab/pcp textbook match', findings);

  await page.getByTestId('pc-example-2').click();
  await expect(page.getByTestId('pc-answer')).toHaveText('No match exists. The search ran out of new overhangs after 2 dominoes: every way of continuing repeats an overhang already seen or makes the rows disagree.');
  await expect(page.getByTestId('lab-note')).toHaveCount(0);
  await expect(page.getByTestId('pc-table')).toContainText('New overhangs');

  await page.getByTestId('pc-example-3').click();
  await expect(page.getByTestId('pc-answer')).toHaveText('No match with up to 12 dominoes. PCP is undecidable, so a longer search might still find one.');
  await expect(page.getByTestId('pc-explored')).toContainText('26 different overhangs explored.');
  await both(page, '/lab/pcp hard instance', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('pc-tiles').fill('ab, b/a');
  await expect(page.getByTestId('pc-error')).toContainText('"ab" is not a domino.');
  await expect(page.getByTestId('pc-answer')).toContainText('No match with up to 12 dominoes.');
  await page.getByTestId('pc-tiles').fill('ab/a, b/bb');
  await expect(page.getByTestId('pc-error')).toHaveCount(0);
  await expect(page.getByTestId('pc-answer')).toHaveText('A match with 2 dominoes: 1 2. Both rows read abb.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=pcp&seed=7');
  const set = practiceSet(7, 5, ['pcp']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Post correspondence problem');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
