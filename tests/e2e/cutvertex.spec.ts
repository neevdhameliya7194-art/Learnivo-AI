import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The cut vertices and bridges lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Cut vertices lab: disc and low values, cut vertices, bridges, blocks, steps, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('articulation');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 426');
  await page.getByTestId('lab-cut').click();
  await expect(page).toHaveURL(/\/lab\/cutvertex$/);

  await expect(page.getByTestId('cv-answer')).toHaveText('Cut vertices: C and D. Bridges: D–G and C–D. 4 blocks.');
  await expect(page.getByTestId('cv-line').nth(1)).toHaveText('low values: A 1, B 1, C 1, D 4, E 4, F 4, G 7');
  await expect(page.getByTestId('cv-line').nth(3)).toHaveText('Back edges: C–A, F–D');
  await expect(page.getByTestId('cv-line').nth(6)).toHaveText('Blocks: {D–E, E–F, F–D} {D–G} {C–D} {A–B, B–C, C–A}');
  await expect(page.getByTestId('cv-vertices')).toContainText('C *');
  await expect(page.getByTestId('lab-note')).toHaveText('1. Start a search at A: disc(A) = low(A) = 1.');
  await expect(page.getByTestId('cv-path')).toHaveText('Search path now: A');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('16. The root A has only one tree child, so it is not a cut vertex.');
  await expect(page.getByTestId('cv-path')).toHaveText('This search tree is finished.');
  await both(page, '/lab/cutvertex triangles', findings);

  await page.getByTestId('cv-example-1').click();
  await expect(page.getByTestId('cv-answer')).toHaveText('No cut vertices and no bridges: the graph is biconnected (one block).');
  await page.getByTestId('cv-example-2').click();
  await expect(page.getByTestId('cv-answer')).toHaveText('Cut vertices: A, B and C. Bridges: B–D, B–E, A–B, C–F and A–C. 5 blocks.');
  await expect(page.getByTestId('cv-line').nth(3)).toHaveText('Back edges: none');
  await page.getByTestId('cv-example-3').click();
  await expect(page.getByTestId('cv-answer')).toHaveText('Cut vertex: C. No bridges. 2 blocks.');
  await both(page, '/lab/cutvertex bow tie', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('cv-edges').fill('A-B B-A');
  await expect(page.getByTestId('cv-error')).toHaveText('The edge B-A is listed twice. This lab uses simple graphs, so list each edge once. Showing the last answer that worked.');
  await expect(page.getByTestId('cv-answer')).toHaveText('Cut vertex: C. No bridges. 2 blocks.');
  await page.getByTestId('cv-edges').fill('A-B B-C C-A D-E');
  await expect(page.getByTestId('cv-error')).toHaveCount(0);
  await expect(page.getByTestId('cv-answer')).toHaveText('No cut vertices. Bridge: D–E. 2 blocks in 2 separate pieces.');
  await page.getByTestId('cv-start').fill('Z');
  await expect(page.getByTestId('cv-error')).toContainText('Vertex "Z" is not in the graph, so the search cannot start there.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=cutvertex&seed=7');
  const set = practiceSet(7, 5, ['cutvertex']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Cut vertices and bridges');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
