import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The walks lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Walks lab: adjacency matrix powers, listed walks, triangles, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('adjacency');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 801');
  await page.getByTestId('lab-walks').click();
  await expect(page).toHaveURL(/\/lab\/walks$/);

  await expect(page.getByTestId('wk-answer')).toHaveText('5 walks of length 3 from 1 to 3 (entry (1, 3) of A³). The graph has 2 triangles (trace of A³ / 6 = 12 / 6).');
  await expect(page.getByTestId('lab-note')).toHaveText('A¹ = A: entry (1, 3) is 1, because there is an edge from 1 to 3.');
  for (let i = 0; i < 2; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('A³ = A² · A: entry (1, 3) = Σ A²[1][m] · A[m][3] = 3·1 (via 1) + 1·1 (via 2) + 1·1 (via 4) = 5. Every walk of length 3 is a walk of length 2 to some m, then the step m → 3.');
  await expect(page.getByTestId('wk-matrix')).toContainText('A^3');
  await expect(page.getByTestId('wk-walks')).toContainText('1 → 3 → 4 → 3');
  await both(page, '/lab/walks square', findings);

  await page.getByTestId('wk-example-2').click();
  await expect(page.getByTestId('wk-answer')).toHaveText('1 walk of length 3 from 1 to 1 (entry (1, 1) of A³). The graph has 1 directed 3-cycle (trace of A³ / 3 = 3 / 3).');
  await expect(page.getByTestId('wk-walks')).toHaveText('1 → 2 → 3 → 1');
  await both(page, '/lab/walks directed', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('wk-edges').fill('1-2 2>3');
  await expect(page.getByTestId('wk-error')).toContainText('Use only a-b edges (undirected) or only a>b arcs (directed), not both.');
  await expect(page.getByTestId('wk-answer')).toContainText('1 directed 3-cycle');
  await page.getByTestId('wk-edges').fill('1-2 1-3 1-4 2-3 2-4 3-4');
  await page.getByTestId('wk-to').fill('2');
  await page.getByTestId('wk-k').fill('2');
  await expect(page.getByTestId('wk-error')).toHaveCount(0);
  await expect(page.getByTestId('wk-answer')).toHaveText('2 walks of length 2 from 1 to 2 (entry (1, 2) of A²). The graph has 4 triangles (trace of A³ / 6 = 24 / 6).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=walks&seed=7');
  const set = practiceSet(7, 5, ['walks']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Walks and adjacency matrix powers');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
