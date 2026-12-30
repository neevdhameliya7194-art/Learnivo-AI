import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The inverted index lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Inverted index lab: posting lists, AND, OR and AND NOT merges, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('posting two-pointer');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 736');
  await page.getByTestId('lab-inverted').click();
  await expect(page).toHaveURL(/\/lab\/invindex$/);

  // AND: the two-pointer intersection of july [2, 3, 4] and new [1, 4].
  await expect(page.getByTestId('ii-answer')).toHaveText('"july AND new" matches document 4 (1 of 4), found with 4 comparisons on the posting lists.');
  await expect(page.getByTestId('ii-stage')).toHaveText('Merge 1 of 1: AND');
  await expect(page.getByTestId('lab-note')).toHaveText('2 > 1: document 1 is missing from the first list. The second pointer moves.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('2 < 4: document 2 is missing from the second list. The first pointer moves.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('4 = 4: document 4 is in both lists, so it goes to the result. Both pointers move.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('One list is used up, so the merge stops. Result: 4.');
  await expect(page.getByTestId('ii-count')).toHaveText('4 comparisons in all. Reading every document instead would look at 21 words.');
  await expect(page.getByTestId('ii-size')).toHaveText('9 different words and 20 postings for 4 documents. Documents are numbered 1, 2, 3… in the order typed.');
  await expect(page.getByTestId('ii-table')).toContainText('2 3 4');
  await both(page, '/lab/invindex and', findings);

  // OR copies the tail without comparing.
  await page.getByTestId('ii-example-1').click();
  await expect(page.getByTestId('ii-answer')).toHaveText('"rise OR forecasts" matches documents 1, 2 and 4 (3 of 4), found with 1 comparison on the posting lists.');
  await expect(page.getByTestId('lab-note')).toHaveText('2 > 1: 1 goes to the result. The second pointer moves.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('One list is used up. The rest of the first list (2, 4) is copied without comparing. Result: 1, 2, 4.');
  await expect(page.getByTestId('ii-count')).toHaveText('1 comparison in all. Reading every document instead would look at 21 words.');

  // AND NOT on the second collection.
  await page.getByTestId('ii-example-2').click();
  await expect(page.getByTestId('ii-answer')).toHaveText('"cat AND NOT dog" matches documents 1 and 6 (2 of 6), found with 4 comparisons on the posting lists.');
  await expect(page.getByTestId('lab-note')).toHaveText('1 < 2: document 1 does not have "dog", so it goes to the result. The first pointer moves.');
  await expect(page.getByTestId('ii-size')).toContainText('14 different words and 24 postings for 6 documents.');
  await both(page, '/lab/invindex and not', findings);

  // Three words: two merges, left to right.
  await page.getByTestId('ii-example-3').click();
  await expect(page.getByTestId('ii-answer')).toHaveText('"cat AND dog OR bird" matches documents 3, 4 and 5 (3 of 6), found with 6 comparisons on the posting lists.');
  await expect(page.getByTestId('ii-stage')).toHaveText('Merge 1 of 2: AND');
  for (let k = 0; k < 5; k++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('ii-stage')).toHaveText('Merge 2 of 2: OR');
  await expect(page.getByTestId('lab-note')).toHaveText('3 < 4: 3 goes to the result. The first pointer moves.');
  await both(page, '/lab/invindex chain', findings);

  // One word: just its posting list.
  await page.getByTestId('ii-query').fill('bird');
  await expect(page.getByTestId('ii-answer')).toHaveText('"bird" matches document 4 (1 of 6), found with 0 comparisons on the posting lists.');
  await expect(page.getByTestId('ii-stage')).toHaveText('One word: no merge');
  await expect(page.getByTestId('lab-note')).toHaveText('A one-word query is just the posting list of "bird": 4. No merging is needed.');

  // Mistakes keep the last answer.
  await page.getByTestId('ii-query').fill('cat dog');
  await expect(page.getByTestId('ii-error')).toHaveText('Put AND, OR or AND NOT between "cat" and "dog". Showing the last answer that worked.');
  await expect(page.getByTestId('ii-answer')).toContainText('"bird" matches document 4');
  await page.getByTestId('ii-query').fill('cat NOT dog');
  await expect(page.getByTestId('ii-error')).toContainText('NOT needs AND before it');
  await page.getByTestId('ii-query').fill('cat AND');
  await expect(page.getByTestId('ii-error')).toContainText('The query ends with AND.');
  await page.getByTestId('ii-query').fill('cat AND dog');
  await expect(page.getByTestId('ii-error')).toHaveCount(0);
  await expect(page.getByTestId('ii-answer')).toHaveText('"cat AND dog" matches documents 3 and 5 (2 of 6), found with 4 comparisons on the posting lists.');
  await page.getByTestId('ii-docs').fill('only one document');
  await expect(page.getByTestId('ii-error')).toContainText('Type at least 2 documents');
  await expect(page.getByTestId('ii-answer')).toContainText('"cat AND dog" matches documents 3 and 5');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=invindex&seed=7');
  const set = practiceSet(7, 5, ['invindex']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Inverted index: Boolean search');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
