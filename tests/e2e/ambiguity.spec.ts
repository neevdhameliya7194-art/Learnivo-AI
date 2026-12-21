import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The derivations and ambiguity lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Ambiguity lab: parse-tree counts, two trees, derivations, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('ambiguous');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 470');
  await page.getByTestId('lab-derivations').click();
  await expect(page).toHaveURL(/\/lab\/ambiguity$/);

  await expect(page.getByTestId('am-answer')).toHaveText('Ambiguous: id + id * id has 2 parse trees, so the grammar is ambiguous.');
  await expect(page.getByTestId('lab-note')).toHaveText('0. E');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('1. ⇒ E + E');
  await expect(page.getByTestId('am-leftmost')).toContainText('id + E * E');
  await expect(page.getByTestId('am-rightmost')).toContainText('E + E * id');
  await both(page, '/lab/ambiguity tree 1', findings);
  await page.getByTestId('am-tree-1').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('1. ⇒ E * E');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('2. ⇒ E + E * E');
  await both(page, '/lab/ambiguity tree 2', findings);

  await page.getByTestId('am-example-1').click();
  await expect(page.getByTestId('am-answer')).toHaveText('id + id * id has exactly one parse tree, so one leftmost and one rightmost derivation. (Other strings may still have more.)');
  await expect(page.getByTestId('am-tree-0')).toHaveCount(0);
  await page.getByTestId('am-example-2').click();
  await expect(page.getByTestId('am-answer')).toHaveText('Ambiguous: i b t i b t a e a has 2 parse trees, so the grammar is ambiguous.');
  await page.getByTestId('am-example-4').click();
  await expect(page.getByTestId('am-answer')).toHaveText('a a b cannot be derived from S: it is not in the language of this grammar.');
  await expect(page.getByTestId('am-leftmost')).toHaveCount(0);

  // Mistakes keep the last answer.
  await page.getByTestId('am-grammar').fill('S -> a S | ε');
  await expect(page.getByTestId('am-error')).toContainText('S → ε is an ε-production.');
  await expect(page.getByTestId('am-answer')).toContainText('cannot be derived');
  await page.getByTestId('am-grammar').fill('S -> S S | a');
  await page.getByTestId('am-input').fill('a a a');
  await expect(page.getByTestId('am-error')).toHaveCount(0);
  await expect(page.getByTestId('am-answer')).toHaveText('Ambiguous: a a a has 2 parse trees, so the grammar is ambiguous.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=ambiguity&seed=7');
  const set = practiceSet(7, 5, ['ambiguity']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Parse trees and ambiguity');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
