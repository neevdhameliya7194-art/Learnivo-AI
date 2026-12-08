import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The trie lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('trie lab: shared prefixes, words inside words, lookups, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('autocomplete');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 101');
  await page.getByTestId('lab-trie').click();
  await expect(page).toHaveURL(/\/lab\/trie$/);

  await expect(page.getByTestId('trie-answer')).toHaveText('13 nodes for 6 words');
  await expect(page.getByTestId('trie-count')).toHaveText('13 nodes besides the root for 21 letters in 6 words: shared prefixes save 8 nodes.');
  await expect(page.getByTestId('trie-height')).toHaveText('Height 5: the longest word has 5 letters, so no lookup takes more than 5 steps.');
  await expect(page.getByTestId('trie-walk')).toHaveText('Walk: root → a → p. All 2 letters found, in 2 steps.');
  await expect(page.getByTestId('trie-word-line')).toHaveText('"ap" is not a stored word: the walk ends on a node that is not marked as the end of a word.');
  await expect(page.getByTestId('trie-prefix-line')).toHaveText('3 stored words start with "ap": app, apple, apt.');
  await expect(page.getByTestId('trie-insert-1')).toHaveText('apple: reuses the 3 nodes of "app" and creates 2 nodes for "le".');
  await expect(page.getByTestId('trie-outline')).toContainText('bath');
  await both(page, '/lab/trie shared prefixes', findings);

  await page.getByTestId('trie-query').fill('bad');
  await expect(page.getByTestId('trie-walk')).toHaveText('Walk: root → b → a, then there is no child "d" under "ba", so the walk stops.');
  await expect(page.getByTestId('trie-word-line')).toHaveText('"bad" is not a stored word.');
  await expect(page.getByTestId('trie-prefix-line')).toHaveText('No stored word starts with "bad".');
  await page.getByTestId('trie-query').fill('Bat');
  await expect(page.getByTestId('trie-word-line')).toHaveText('"bat" is a stored word: the walk ends on a node marked as the end of a word.');
  await expect(page.getByTestId('trie-prefix-line')).toHaveText('2 stored words start with "bat": bat, bath.');

  await page.getByTestId('trie-example-1').click();
  await expect(page.getByTestId('trie-answer')).toHaveText('5 nodes for 2 words');
  await expect(page.getByTestId('trie-insert-1')).toHaveText('app: reuses the 3 nodes of "app" and creates no node; the node of its last letter is marked as the end of a word.');
  await expect(page.getByTestId('trie-insert-2')).toHaveText('apple: already stored, so nothing changes.');
  await expect(page.getByTestId('trie-prefix-line')).toHaveText('2 stored words start with "app": app, apple.');

  await page.getByTestId('trie-example-2').click();
  await expect(page.getByTestId('trie-answer')).toHaveText('9 nodes for 3 words');
  await expect(page.getByTestId('trie-count')).toHaveText('9 nodes besides the root: no two words share a first letter, so nothing is shared.');
  await expect(page.getByTestId('trie-prefix-line')).toHaveText('1 stored word starts with "do": dog.');

  await page.getByTestId('trie-example-3').click();
  await expect(page.getByTestId('trie-answer')).toHaveText('12 nodes for 7 words');
  await expect(page.getByTestId('trie-count')).toHaveText('12 nodes besides the root for 25 letters in 7 words: shared prefixes save 13 nodes.');
  await expect(page.getByTestId('trie-prefix-line')).toHaveText('4 stored words start with "tr": tree, trie, trip, try.');
  await both(page, '/lab/trie autocomplete', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('trie-words').fill('app, b2b');
  await expect(page.getByTestId('trie-error')).toContainText('"b2b" is not a word. Use letters only.');
  await expect(page.getByTestId('trie-answer')).toHaveText('12 nodes for 7 words');
  await page.getByTestId('trie-words').fill('');
  await expect(page.getByTestId('trie-error')).toContainText('Type the words to store, separated by commas, like app, apple, bat.');
  await page.getByTestId('trie-query').fill('');
  await expect(page.getByTestId('trie-query-error')).toHaveText('Type a word or the start of a word to look for.');
  await expect(page.getByTestId('trie-prefix-line')).toHaveText('4 stored words start with "tr": tree, trie, trip, try.');
  await page.getByTestId('trie-query').fill('t-e');
  await expect(page.getByTestId('trie-query-error')).toHaveText('Use letters only in the word to look for.');
  await page.getByTestId('trie-words').fill('a');
  await expect(page.getByTestId('trie-error')).toHaveCount(0);
  await expect(page.getByTestId('trie-answer')).toHaveText('1 node for 1 word');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=trie&seed=7');
  const set = practiceSet(7, 5, ['trie']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Trie node count');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
