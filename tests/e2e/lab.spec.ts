import { expect, test } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

// The visual lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('visual lab: hub, sorting, binary search and graph traversal step correctly', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/tools');
  await page.getByText('Engineering visual lab').click();
  await expect(page).toHaveURL(/\/lab$/);
  await audit(page, '/lab', 'light', findings);

  // The list is grouped by subject and can be searched and filtered.
  await expect(page.getByTestId('labs-count')).toHaveText('128 simulations in 16 subjects');
  await expect(page.getByRole('heading', { name: 'Operating systems', exact: true })).toBeVisible();
  await page.getByTestId('labs-search').fill('karnaugh');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 128');
  await expect(page.getByTestId('lab-boolean')).toBeVisible();
  await expect(page.getByTestId('lab-sorting')).toHaveCount(0);
  await page.getByTestId('labs-search').fill('quantum teleport');
  await expect(page.getByTestId('labs-empty')).toHaveText('Nothing in the lab matches “quantum teleport”.');
  await audit(page, '/lab (no match)', 'light', findings);
  await page.getByTestId('labs-search').fill('');
  await page.getByTestId('labs-tag-operating-systems').click();
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 10 of 128');
  await expect(page.getByTestId('lab-cpu')).toBeVisible();
  await expect(page.getByTestId('lab-sorting')).toHaveCount(0);
  await page.getByTestId('labs-tag-all').click();

  // Sorting: step forward, then jump to the end.
  await page.getByTestId('lab-sorting').click();
  await page.getByTestId('sort-input').fill('5, 1, 4, 2');
  await expect(page.getByTestId('lab-note')).toContainText(/./);
  await page.getByTestId('lab-next').click();
  await expect(page.getByText(/Step 2 of/)).toBeVisible();
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('sort-bars')).toHaveAttribute('aria-label', /^List: 1 \(in place\), 2 \(in place\), 4 \(in place\), 5 \(in place\)$/);
  await page.getByTestId('sort-merge').click();
  await expect(page.getByText(/Step 1 of/)).toBeVisible(); // a new algorithm rewinds
  await page.getByTestId('sort-input').fill('7');
  await expect(page.getByText('Use at least 2 numbers.')).toBeVisible();
  await audit(page, '/lab/sorting', 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, '/lab/sorting', 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });

  // Binary search.
  await page.goto('/lab/search');
  await page.getByTestId('search-target').fill('77');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toContainText('found after');
  await page.getByTestId('search-target').fill('4');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toContainText('not in the list');
  await audit(page, '/lab/search', 'light', findings);

  // Graph traversal: BFS and DFS orders from A.
  await page.goto('/lab/graphs');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('graph-visited')).toHaveText('Visited: A → B → C → D → G → E → F');
  await page.getByRole('tab', { name: 'DFS' }).click();
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('graph-visited')).toHaveText('Visited: A → B → D → F → G → E → C');
  await audit(page, '/lab/graphs', 'light', findings);
  await page.getByRole('tab', { name: 'Search tree' }).click();
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('bst-summary')).toContainText('In-order (always sorted): 20, 30, 40, 50, 60, 70, 80');
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, '/lab/graphs (tree)', 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });

  expect(findings).toEqual([]);
});

test('visual lab: matrices, logic circuits and the perceptron', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);

  await page.goto('/lab/matrix');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Row 2 of A · column 2 of B = 3×6 + 4×8 = 50.');
  await page.getByTestId('matrix-b').fill('1 2 3');
  await expect(page.getByTestId('matrix-error')).toContainText('A has 2 columns but B has 1 row');
  await page.getByRole('tab', { name: 'Determinant' }).click();
  await expect(page.getByTestId('matrix-det')).toHaveText('det(A) = -2');
  await audit(page, '/lab/matrix', 'light', findings);

  await page.goto('/lab/logic');
  await expect(page.getByTestId('gate-out')).toHaveAttribute('aria-label', 'Out is 0'); // 1 AND 0
  await page.getByRole('switch', { name: 'Input B' }).click();
  await expect(page.getByTestId('gate-out')).toHaveAttribute('aria-label', 'Out is 1');
  await page.getByTestId('gate-XOR').click();
  await expect(page.getByTestId('gate-out')).toHaveAttribute('aria-label', 'Out is 0');
  await audit(page, '/lab/logic', 'light', findings);
  await page.getByRole('tab', { name: '4-bit adder' }).click();
  await page.getByTestId('ripple-x').fill('15');
  await page.getByTestId('ripple-y').fill('1');
  await expect(page.getByTestId('ripple-result')).toHaveText('= 10000  (16)');
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, '/lab/logic (adder)', 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });

  await page.goto('/lab/neuron');
  await expect(page.getByTestId('neuron-working')).toContainText('sigmoid(z)');
  await page.getByRole('tab', { name: 'Perceptron learning' }).click();
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('train-verdict')).toContainText('AND is linearly separable');
  await page.getByTestId('train-XOR').click();
  await expect(page.getByTestId('train-verdict')).toContainText('never gets all four rows right');
  await audit(page, '/lab/neuron', 'light', findings);

  expect(findings).toEqual([]);
});

test('visual lab: shortest paths on a typed graph and DC circuits', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);

  // Dijkstra on the sample weighted graph.
  await page.goto('/lab/graphs');
  await page.getByRole('tab', { name: 'Shortest path' }).click();
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Done. Shortest distances from A: A 0, B 4, C 2, D 9, E 5, F 11, G 9.');
  await page.getByTestId('dijkstra-to-F').click();
  await expect(page.getByTestId('dijkstra-path')).toHaveText('A → B → D → F (total 11)');
  await audit(page, '/lab/graphs (shortest path)', 'light', findings);

  // A graph the student types: a bad edge is explained, a good one is solved.
  await page.getByTestId('graph-source-mine').click();
  await page.getByTestId('graph-edges').fill('A->B');
  await expect(page.getByText('“A->B” isn’t an edge. Write it like A-B 4.')).toBeVisible();
  await page.getByTestId('graph-edges').fill('A-B 7, A-C 9, A-F 14, B-C 10, B-D 15, C-D 11, C-F 2, D-E 6, E-F 9, X-Y 1');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toContainText('Not reachable: X, Y.');
  await page.getByTestId('dijkstra-to-E').click();
  await expect(page.getByTestId('dijkstra-path')).toHaveText('A → C → F → E (total 20)');
  await page.getByTestId('dijkstra-to-X').click();
  await expect(page.getByTestId('dijkstra-path')).toHaveText('X cannot be reached from A.');
  // Traversals use the typed graph too.
  await page.getByRole('tab', { name: 'BFS' }).click();
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('graph-visited')).toHaveText('Visited: A → B → C → F → D → E');
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, '/lab/graphs (my graph)', 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });

  // DC circuits, from the lab hub.
  await page.goto('/lab');
  await page.getByTestId('lab-dc').click();
  await expect(page).toHaveURL(/\/lab\/circuits$/);
  await expect(page.getByTestId('circuit-summary')).toHaveText('R1 + (R2 ∥ R3): total 22 Ω, 545 mA from the source');
  await expect(page.getByTestId('circuit-results')).toHaveCount(0); // results come at the end of the steps
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('circuit-row-R1')).toContainText('5.45 V');
  await expect(page.getByTestId('circuit-row-R2')).toContainText('327 mA');
  await expect(page.getByTestId('circuit-results')).toContainText('Kirchhoff’s current law');
  await audit(page, '/lab/circuits', 'light', findings);

  await page.getByTestId('circuit-ex-divider').click();
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('circuit-row-R2')).toContainText('3.4 V');
  await page.getByTestId('circuit-net').fill('10 * 20');
  await expect(page.getByText(/Use \+ for series and \|\| for parallel\./)).toBeVisible();
  await page.getByTestId('circuit-net').fill('100 || 100');
  await page.getByTestId('circuit-volts').fill('0');
  await expect(page.getByText('Use a source voltage above 0 and up to 1000 V.')).toBeVisible();
  await page.getByTestId('circuit-volts').fill('10');
  await expect(page.getByTestId('circuit-summary')).toHaveText('R1 ∥ R2: total 50 Ω, 200 mA from the source');
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, '/lab/circuits', 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });

  expect(findings).toEqual([]);
});
