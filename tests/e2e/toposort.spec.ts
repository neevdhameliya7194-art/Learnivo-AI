import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The topological sort lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('topological sort lab: Kahn, DFS, a cycle, strong components, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-tag-dsa').click();
  await page.getByTestId('lab-topological').click();
  await expect(page).toHaveURL(/\/lab\/toposort$/);

  await expect(page.getByTestId('topo-answer')).toHaveText('Topological order: 4, 5, 0, 2, 3, 1');
  await expect(page.getByTestId('topo-step')).toHaveCount(6);
  await expect(page.getByTestId('topo-step').first()).toHaveText('1. In-degree 0: 4, 5. Take the smallest, 4. Remove its edges to 0, 1. In-degrees now: 0=1, 1=1, 2=1, 3=1, 5=0.');
  await expect(page.getByTestId('topo-note')).toContainText('Other orders are correct too');
  await both(page, '/lab/toposort kahn', findings);

  await page.getByTestId('topo-tab-dfs').click();
  await expect(page.getByTestId('topo-answer')).toHaveText('Topological order: 5, 4, 2, 3, 1, 0');
  await expect(page.getByTestId('topo-note')).toContainText('Finishing order: 0, 1, 3, 2, 4, 5.');
  await both(page, '/lab/toposort dfs', findings);

  // Only one order, then a cycle.
  await page.getByTestId('topo-tab-kahn').click();
  await page.getByTestId('topo-example-1').click();
  await expect(page.getByTestId('topo-answer')).toHaveText('Topological order: A, B, C, D');
  await expect(page.getByTestId('topo-note')).toHaveText('No step had a choice, so this is the only topological order.');
  await page.getByTestId('topo-example-2').click();
  await expect(page.getByTestId('topo-answer')).toHaveText('No topological order: the graph has a cycle (B → C → D → B)');
  await expect(page.getByTestId('topo-note')).toContainText('B, C, D, E can never be output');
  await page.getByTestId('topo-tab-dfs').click();
  await expect(page.getByTestId('topo-answer')).toHaveText('No topological order: the graph has a cycle (B → C → D → B)');

  await page.getByTestId('topo-tab-scc').click();
  await expect(page.getByTestId('topo-answer')).toHaveText('3 strongly connected components: {A}, {B, C, D}, {E}');
  await page.getByTestId('topo-example-3').click();
  await expect(page.getByTestId('topo-answer')).toHaveText('2 strongly connected components: {A, B, C}, {D, E, F}');
  await expect(page.getByTestId('topo-step')).toHaveCount(4);
  await both(page, '/lab/toposort scc', findings);

  // A mistake keeps the last graph.
  await page.getByTestId('topo-edges').fill('A->B, B->');
  await expect(page.getByTestId('topo-error')).toContainText('is not an edge');
  await expect(page.getByTestId('topo-answer')).toHaveText('2 strongly connected components: {A, B, C}, {D, E, F}');
  await page.getByTestId('topo-edges').fill('X->Y, Y->X');
  await expect(page.getByTestId('topo-answer')).toHaveText('1 strongly connected component: {X, Y}');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=topo&seed=3');
  const set = practiceSet(3, 5, ['topo']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Topological order');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
