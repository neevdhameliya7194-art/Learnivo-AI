import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The LALR lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('LALR lab: LR(1) sets, merging by core, both tables, conflicts, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('lalr');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 528');
  await page.getByTestId('lab-clr(1)').click();
  await expect(page).toHaveURL(/\/lab\/lalr$/);

  await expect(page.getByTestId('lr-answer')).toHaveText('10 LR(1) item sets; 3 groups share a core, so LALR(1) has 7 states. No conflicts: the grammar is CLR(1) and LALR(1), and SLR(1).');
  await expect(page.getByTestId('lr-compare')).toHaveText('SLR(1): 7 states, 0 conflicts. LALR(1): 7 states, 0 conflicts. CLR(1): 10 states, 0 conflicts.');
  await expect(page.getByTestId('lr-lalr-sets')).toContainText('I3/6: C → c • C, c/d/$  |  C → • c C, c/d/$  |  C → • d, c/d/$');
  await expect(page.getByTestId('lr-lr1-sets')).toContainText("I0: S' → • S, $  |  S → • C C, $  |  C → • c C, c/d  |  C → • d, c/d");
  await expect(page.getByTestId('lr-table')).toContainText('s3/6');
  await expect(page.getByTestId('lr-conflict-none')).toHaveText('No conflicts in the LALR(1) table.');
  await page.getByTestId('lr-view-clr').click();
  await expect(page.getByTestId('lr-conflict-none')).toHaveText('No conflicts in the CLR(1) table.');
  await expect(page.getByTestId('lr-table')).not.toContainText('s3/6');
  await both(page, '/lab/lalr S → CC', findings);

  await page.getByTestId('lr-example-1').click();
  await expect(page.getByTestId('lr-answer')).toHaveText('14 LR(1) item sets; 4 groups share a core, so LALR(1) has 10 states. No conflicts: the grammar is CLR(1) and LALR(1), and not SLR(1).');
  await expect(page.getByTestId('lr-compare')).toHaveText('SLR(1): 10 states, 1 conflict. LALR(1): 10 states, 0 conflicts. CLR(1): 14 states, 0 conflicts.');

  await page.getByTestId('lr-example-2').click();
  await page.getByTestId('lr-view-lalr').click();
  await expect(page.getByTestId('lr-answer')).toHaveText('14 LR(1) item sets; 1 group shares a core, so LALR(1) has 13 states. CLR(1) but not LALR(1): merging adds 2 reduce/reduce conflicts.');
  await expect(page.getByTestId('lr-conflict-0')).toHaveText('reduce/reduce: State 6/9 on d: reduce by A → c or by B → c.');
  await both(page, '/lab/lalr merge conflict', findings);

  await page.getByTestId('lr-example-3').click();
  await expect(page.getByTestId('lr-answer')).toHaveText('7 LR(1) item sets; no two share a core, so LALR(1) has the same 7 states. Not LR(1): 4 conflicts even in the canonical table, so it is neither CLR(1) nor LALR(1).');
  await expect(page.getByTestId('lr-conflict-0')).toHaveText('shift/reduce: State 5 on +: shift, or reduce by E → E + E.');

  // Mistakes keep the last answer.
  await page.getByTestId('lr-grammar').fill('S -> A b');
  await expect(page.getByTestId('lr-error')).toContainText('A looks like a nonterminal but has no production.');
  await expect(page.getByTestId('lr-answer')).toContainText('7 LR(1) item sets');
  await page.getByTestId('lr-grammar').fill('S -> A A\nA -> a A | b');
  await expect(page.getByTestId('lr-error')).toHaveCount(0);
  await expect(page.getByTestId('lr-answer')).toHaveText('10 LR(1) item sets; 3 groups share a core, so LALR(1) has 7 states. No conflicts: the grammar is CLR(1) and LALR(1), and SLR(1).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=lalr&seed=7');
  const set = practiceSet(7, 5, ['lalr']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('CLR(1) and LALR(1) parsing');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
