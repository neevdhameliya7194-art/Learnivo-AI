import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The decision-tree lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('decision tree lab: play tennis, other tables, measures that disagree, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('AI / ML');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 10 of 127');
  await page.getByTestId('lab-decision').click();
  await expect(page).toHaveURL(/\/lab\/dtree$/);

  await expect(page.getByTestId('dtree-answer')).toHaveText('Root: Outlook (highest information gain)');
  await expect(page.getByTestId('dtree-entropy')).toHaveText(['14 rows: 5 No, 9 Yes.', 'Entropy(S) = −(5/14)log₂(5/14) − (9/14)log₂(9/14) = 0.94 bits.']);
  await expect(page.getByTestId('dtree-scores')).toContainText('0.247');
  await expect(page.getByTestId('dtree-scores')).toContainText('0.152');
  await expect(page.getByTestId('dtree-scores')).toContainText('0.048');
  await expect(page.getByTestId('dtree-scores')).toContainText('0.029');
  await expect(page.getByTestId('dtree-choice')).toHaveText('All three measures choose Outlook: ID3 (gain), C4.5 (gain ratio) and CART (smallest Gini).');
  await expect(page.getByTestId('dtree-step').nth(3)).toHaveText('Entropy after the split = (5/14)(0.971) + (4/14)(0) + (5/14)(0.971) = 0.694.');
  await expect(page.getByTestId('dtree-step').nth(4)).toHaveText('Gain(S, Outlook) = 0.94 − 0.694 = 0.247.');
  await both(page, '/lab/dtree play tennis', findings);

  await page.getByTestId('dtree-example-1').click();
  await expect(page.getByTestId('dtree-answer')).toHaveText('Root: Age (highest information gain)');
  await expect(page.getByTestId('dtree-entropy').first()).toHaveText('10 rows: 4 No, 6 Yes.');

  await page.getByTestId('dtree-example-2').click();
  await expect(page.getByTestId('dtree-answer')).toHaveText('Root: Id (highest information gain)');
  await expect(page.getByTestId('dtree-choice')).toHaveText('ID3 (gain) chooses Id, C4.5 (gain ratio) chooses Size and CART (smallest Gini) chooses Id.');
  await both(page, '/lab/dtree disagree', findings);

  // A mistake keeps the last table.
  await page.getByTestId('dtree-table').fill('A, B\nx, yes\ny');
  await expect(page.getByTestId('dtree-error')).toContainText('Row 2 has 1 value; it needs 2, one for each column.');
  await expect(page.getByTestId('dtree-answer')).toHaveText('Root: Id (highest information gain)');
  await page.getByTestId('dtree-table').fill('Wind, Play\nweak, yes\nweak, yes\nstrong, no\nstrong, yes');
  await expect(page.getByTestId('dtree-answer')).toHaveText('Root: Wind (highest information gain)');
  await expect(page.getByTestId('dtree-scores')).toContainText('0.311');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=entropy&seed=3');
  const set = practiceSet(3, 5, ['entropy']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Entropy and information gain');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
