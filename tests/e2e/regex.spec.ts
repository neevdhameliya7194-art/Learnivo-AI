import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The regular expression lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('regular expression lab: the ε-NFA, test strings, shortest strings, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('thompson');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 135');
  await page.getByTestId('lab-regular').click();
  await expect(page).toHaveURL(/\/lab\/regex$/);

  await expect(page.getByTestId('re-answer')).toHaveText('ε-NFA with 14 states and 16 moves; 2 of 4 test strings accepted');
  await expect(page.getByTestId('re-summary')).toHaveText('r = (a + b)*abb. Start state q0, final state q13, alphabet {a, b}.');
  await expect(page.getByTestId('re-test')).toHaveCount(4);
  await expect(page.getByTestId('re-test').nth(0)).toHaveText('abb: accepted');
  await expect(page.getByTestId('re-test').nth(3)).toHaveText('ε: rejected');
  await expect(page.getByTestId('re-shortest')).toHaveText('Shortest strings in the language: abb, aabb, babb, aaabb, ababb, baabb, bbabb, aaaabb, …');
  await expect(page.getByTestId('re-move')).toHaveCount(13);
  await expect(page.getByTestId('re-move').first()).toHaveText('q0 ε → q1, q2');
  await expect(page.getByTestId('re-step')).toHaveCount(10);
  await both(page, '/lab/regex ends with abb', findings);

  await page.getByTestId('re-example-1').click();
  await expect(page.getByTestId('re-answer')).toHaveText('ε-NFA with 8 states and 11 moves; 2 of 3 test strings accepted');
  await expect(page.getByTestId('re-shortest')).toHaveText('Shortest strings in the language: ε, a, b, aa, ab, bb, aaa, aab, …');
  await page.getByTestId('re-example-3').click();
  await expect(page.getByTestId('re-shortest')).toHaveText('Shortest strings in the language: b, ab');
  await both(page, '/lab/regex optional', findings);

  // Typing | means the same as +, and no test strings is fine.
  await page.getByTestId('re-regex').fill('ab|c');
  await page.getByTestId('re-tests').fill('');
  await expect(page.getByTestId('re-answer')).toHaveText('ε-NFA with 8 states and 8 moves');
  await expect(page.getByTestId('re-summary')).toContainText('r = ab + c.');
  await expect(page.getByTestId('re-test')).toHaveCount(0);

  // Mistakes keep the last answer.
  await page.getByTestId('re-regex').fill('(ab');
  await expect(page.getByTestId('re-error')).toContainText('A bracket "(" is never closed.');
  await expect(page.getByTestId('re-answer')).toHaveText('ε-NFA with 8 states and 8 moves');
  await page.getByTestId('re-regex').fill('*a');
  await expect(page.getByTestId('re-error')).toContainText('A star * has nothing before it to repeat.');
  await page.getByTestId('re-regex').fill('a*');
  await page.getByTestId('re-tests').fill('a-b');
  await expect(page.getByTestId('re-error')).toContainText('Test string "a-b" has a character that is not a letter or digit.');
  await page.getByTestId('re-tests').fill('aaa b');
  await expect(page.getByTestId('re-error')).toHaveCount(0);
  await expect(page.getByTestId('re-answer')).toHaveText('ε-NFA with 4 states and 5 moves; 1 of 2 test strings accepted');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=regex&seed=7');
  const set = practiceSet(7, 5, ['regex']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Regular expressions');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
