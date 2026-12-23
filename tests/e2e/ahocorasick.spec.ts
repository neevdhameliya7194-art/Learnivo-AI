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

test('Aho–Corasick lab: trie, failure links, matches, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('aho–corasick');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 664');
  await page.getByTestId('lab-many').click();
  await expect(page).toHaveURL(/\/lab\/ahocorasick$/);

  await expect(page.getByTestId('ah-answer')).toHaveText('3 matches in one pass: she at 2, he at 3, hers at 3.');
  await expect(page.getByTestId('lab-note')).toHaveText('Letter 1 is u. The root has no edge u, so we stay there.');
  await expect(page.getByTestId('ah-cost')).toHaveText('Moves: 7 (6 letters and 1 failure link). Trying every word at every place takes 23 comparisons.');
  await expect(page.getByTestId('ah-table')).toContainText('4 sh');
  for (let i = 0; i < 4; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Letter 5 is r. “she” has no edge r: failure link to “he”. From there the edge r leads to “her”.');
  await both(page, '/lab/ahocorasick failure link', findings);

  await page.getByTestId('ah-example-1').click();
  await expect(page.getByTestId('ah-answer')).toHaveText('5 matches in one pass: bc at 2, c at 3, bc at 7, c at 8, abcd at 6.');
  await page.getByTestId('ah-example-2').click();
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Letter 6 is c. The edge c leads from “atti” to “attic”. Found: attic and tic.');
  await both(page, '/lab/ahocorasick attic', findings);
  await page.getByTestId('ah-example-3').click();
  await expect(page.getByTestId('ah-answer')).toContainText('7 matches in one pass: acg at 1, cgt at 2');

  // Mistakes keep the last answer.
  await page.getByTestId('ah-words').fill('acg a-b');
  await expect(page.getByTestId('ah-error')).toHaveText('"a-b": use only letters a to z and digits. Showing the last answer that worked.');
  await expect(page.getByTestId('ah-answer')).toContainText('7 matches');
  await page.getByTestId('ah-words').fill('zz');
  await expect(page.getByTestId('ah-error')).toHaveCount(0);
  await expect(page.getByTestId('ah-answer')).toHaveText('None of the words is in the text.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=ahocorasick&seed=7');
  const set = practiceSet(7, 5, ['ahocorasick']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Aho–Corasick');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
