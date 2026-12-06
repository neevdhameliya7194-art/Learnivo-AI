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
  await page.getByRole('tab', { name: 'Depth-first' }).click();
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
