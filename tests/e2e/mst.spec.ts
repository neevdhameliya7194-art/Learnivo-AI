import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The minimum spanning tree lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('minimum spanning tree lab: Kruskal and Prim, a graph that is not connected, and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('lab-minimum').click();
  await expect(page).toHaveURL(/\/lab\/mst$/);

  // Kruskal on the textbook graph.
  await expect(page.getByTestId('mst-answer')).toHaveText('Minimum spanning tree weight = 37');
  await expect(page.getByTestId('mst-edges-taken')).toHaveText('Taken in this order: G–H (1), C–I (2), F–G (2), A–B (4), C–F (4), C–D (7), A–H (8), D–E (9)');
  await expect(page.getByTestId('lab-note')).toContainText('Sort the 14 edges by weight: G–H (1), C–I (2), F–G (2)');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('G–H (1): G and H are in different parts, so take it. 1 of 8 edges.');
  await expect(page.getByRole('img', { name: /Edges taken so far: G–H weight 1\.$/ })).toBeVisible();
  await expect(page.getByTestId('mst-sorted')).toContainText('cycle, skip');
  await expect(page.getByTestId('mst-sorted')).toContainText('not needed');
  await both(page, '/lab/mst kruskal', findings);
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('8 edges join all 9 nodes: the minimum spanning tree weighs 1 + 2 + 2 + 4 + 4 + 7 + 8 + 9 = 37.');

  // Prim gives the same weight from any start.
  await page.getByRole('tab', { name: 'Prim' }).click();
  await expect(page.getByTestId('mst-answer')).toHaveText('Minimum spanning tree weight = 37');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Edges leaving the tree: A–B (4), A–H (8). The cheapest is A–B (4), so B joins the tree.');
  await page.getByTestId('mst-start-G').click();
  await expect(page.getByTestId('mst-edges-taken')).toContainText('From G, in this order: G–H (1), F–G (2)');
  await expect(page.getByTestId('mst-answer')).toHaveText('Minimum spanning tree weight = 37');
  await both(page, '/lab/mst prim', findings);

  await page.getByTestId('mst-example-1').click();
  await expect(page.getByTestId('mst-answer')).toHaveText('Minimum spanning tree weight = 16');

  // A graph in two pieces has no spanning tree, and the screen says so.
  await page.getByTestId('mst-example-2').click();
  await expect(page.getByTestId('mst-answer')).toHaveText('Not connected: no spanning tree');
  await expect(page.getByTestId('mst-warning')).toHaveText('Only the part that contains A was built (weight 4).');
  await page.getByRole('tab', { name: 'Kruskal' }).click();
  await expect(page.getByTestId('mst-warning')).toHaveText('The parts found weigh 6 in all: a minimum spanning forest.');

  // A mistake keeps the last graph on screen.
  await page.getByTestId('mst-edges').fill('A-A 3');
  await expect(page.getByText('A-A joins a node to itself. Leave out self-loops.')).toBeVisible();
  await expect(page.getByTestId('mst-answer')).toHaveText('Not connected: no spanning tree');
  await page.getByTestId('mst-edges').fill('P-Q 5, Q-R 1, P-R 2');
  await expect(page.getByTestId('mst-answer')).toHaveText('Minimum spanning tree weight = 3');

  // Practise.
  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=mst&seed=8');
  const set = practiceSet(8, 5, ['mst']);
  await page.getByTestId('practice-start').click();
  await expect(page.getByTestId('practice-name')).toHaveText('Minimum spanning tree');
  await page.getByTestId('practice-answer').fill(set[0]!.answer);
  await page.getByTestId('practice-check').click();
  await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
