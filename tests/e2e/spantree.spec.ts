import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The matrix-tree lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Matrix-tree lab: Laplacian, cofactor, every tree, parallel edges, a disconnected graph, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('matrix-tree');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 397');
  await page.getByTestId('lab-kirchhoff').click();
  await expect(page).toHaveURL(/\/lab\/spantree$/);

  await expect(page.getByTestId('st-answer')).toHaveText('8 spanning trees: delete row and column A of the Laplacian, and the 3×3 minor left has determinant 8.');
  await expect(page.getByTestId('lab-note')).toHaveText('Spanning tree 1 of 8: A-B, B-C, C-D.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Spanning tree 2 of 8: A-B, B-C, D-A.');
  await expect(page.getByTestId('st-step-0')).toHaveText('Degrees: A 3, B 2, C 3, D 2.');
  await expect(page.getByTestId('st-step-3')).toHaveText('Eliminating without row swaps gives pivots 2, 5/2, 8/5; their product is the determinant, 8.');
  await expect(page.getByTestId('st-step-4')).toHaveText('τ(G) = 8. Listing every set of 3 edges without a cycle finds the same 8.');
  await expect(page.getByTestId('st-laplacian')).toContainText('−1');
  await both(page, '/lab/spantree square and diagonal', findings);

  await page.getByTestId('st-example-1').click();
  await expect(page.getByTestId('st-answer')).toHaveText('16 spanning trees: delete row and column A of the Laplacian, and the 3×3 minor left has determinant 16.');
  await page.getByTestId('st-removed').fill('D');
  await expect(page.getByTestId('st-answer')).toHaveText('16 spanning trees: delete row and column D of the Laplacian, and the 3×3 minor left has determinant 16.');
  await expect(page.getByTestId('st-step-3')).toHaveText('Eliminating without row swaps gives pivots 3, 8/3, 2; their product is the determinant, 16.');

  await page.getByTestId('st-example-2').click();
  await expect(page.getByTestId('st-answer')).toHaveText('12 spanning trees: delete row and column A of the Laplacian, and the 4×4 minor left has determinant 12.');

  await page.getByTestId('st-example-3').click();
  await expect(page.getByTestId('st-answer')).toHaveText('5 spanning trees: delete row and column C of the Laplacian, and the 2×2 minor left has determinant 5.');
  await expect(page.getByTestId('lab-note')).toHaveText('Spanning tree 1 of 5: A-B #1, B-C.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Spanning tree 3 of 5: A-B #2, B-C.');
  await both(page, '/lab/spantree parallel edges', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('st-removed').fill('Q');
  await expect(page.getByTestId('st-error')).toHaveText('Vertex "Q" is not in the graph, so its row and column cannot be deleted. Showing the last answer that worked.');
  await expect(page.getByTestId('st-answer')).toContainText('5 spanning trees');
  await page.getByTestId('st-edges').fill('A-B B-B');
  await expect(page.getByTestId('st-error')).toHaveText('"B-B" is a loop; a loop is never part of a spanning tree, so leave it out. Showing the last answer that worked.');
  await page.getByTestId('st-edges').fill('A-B C-D');
  await page.getByTestId('st-removed').fill('A');
  await expect(page.getByTestId('st-error')).toHaveCount(0);
  await expect(page.getByTestId('st-answer')).toHaveText('0 spanning trees: the graph is disconnected, and the 3×3 minor of the Laplacian has determinant 0.');
  await expect(page.getByTestId('lab-note')).toHaveText('No spanning tree: some vertices cannot be reached from the others.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=spantree&seed=7');
  const set = practiceSet(7, 5, ['spantree']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Counting spanning trees');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
