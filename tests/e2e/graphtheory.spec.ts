import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The graph theory lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('graph theory lab: degrees, Euler, Hamilton, bipartite, colouring, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('chromatic');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 147');
  await page.getByTestId('lab-graph').click();
  await expect(page).toHaveURL(/\/lab\/graphtheory$/);

  await expect(page.getByTestId('gt-answer')).toHaveText('4 vertices, 5 edges, chromatic number 3');
  await expect(page.getByTestId('gt-kinds')).toHaveText('Not a complete graph, a cycle, a tree or a regular graph.');
  await expect(page.getByTestId('gt-connected')).toHaveText('Connected: there is a path between every two vertices.');
  await expect(page.getByTestId('gt-handshake')).toHaveText('Sum of degrees = 3 + 2 + 3 + 2 = 10 = 2 × 5 edges');
  await expect(page.getByTestId('gt-odd')).toHaveText('Vertices of odd degree: A, C (always an even number of them).');
  await expect(page.getByTestId('gt-euler')).toHaveText('Euler trail: yes (no circuit)');
  await expect(page.getByTestId('gt-euler-walk')).toHaveText('One of them: A → B → C → A → D → C');
  await expect(page.getByTestId('gt-hamilton')).toHaveText('Hamiltonian cycle: yes');
  await expect(page.getByTestId('gt-hamilton-reason')).toHaveText('For example A → B → C → D → A.');
  await expect(page.getByTestId('gt-bipartite')).toHaveText('Bipartite: no');
  await expect(page.getByTestId('gt-chromatic')).toHaveText('Chromatic number χ = 3');
  await expect(page.getByTestId('gt-colour')).toHaveCount(3);
  await both(page, '/lab/graphtheory square', findings);

  await page.getByTestId('gt-example-1').click();
  await expect(page.getByTestId('gt-kinds')).toHaveText('This is a complete graph K5 and a 4-regular graph.');
  await expect(page.getByTestId('gt-euler')).toHaveText('Euler circuit: yes');
  await expect(page.getByTestId('gt-chromatic-reason')).toHaveText('Every pair of vertices is joined, so all 5 need different colours.');

  await page.getByTestId('gt-example-2').click();
  await expect(page.getByTestId('gt-bipartite')).toHaveText('Bipartite: yes');
  await expect(page.getByTestId('gt-bipartite-reason')).toContainText('Sides: {A, B, C} and {X, Y, Z}.');
  await expect(page.getByTestId('gt-chromatic-reason')).toHaveText('The graph is bipartite and has an edge, so exactly 2 colours are needed.');
  await expect(page.getByTestId('gt-euler')).toHaveText('Euler trail or circuit: no');

  await page.getByTestId('gt-example-3').click();
  await expect(page.getByTestId('gt-answer')).toHaveText('10 vertices, 15 edges, chromatic number 3');
  await expect(page.getByTestId('gt-hamilton')).toHaveText('Hamiltonian cycle: no');
  await expect(page.getByTestId('gt-hamilton-reason')).toHaveText('Every way of visiting all the vertices once was tried, and none closes into a cycle.');
  await expect(page.getByTestId('gt-bipartite-reason')).toContainText('It contains a cycle of odd length (5)');
  await both(page, '/lab/graphtheory Petersen', findings);

  await page.getByTestId('gt-example-4').click();
  await expect(page.getByTestId('gt-kinds')).toHaveText('This is a tree (connected with V − 1 edges).');
  await expect(page.getByTestId('gt-hamilton-reason')).toHaveText('C has degree less than 2, so a cycle cannot pass through it.');

  // Mistakes keep the last graph.
  await page.getByTestId('gt-edges').fill('A-B, A-A');
  await expect(page.getByTestId('gt-error')).toContainText('A-A joins a vertex to itself.');
  await expect(page.getByTestId('gt-kinds')).toHaveText('This is a tree (connected with V − 1 edges).');
  await page.getByTestId('gt-edges').fill('A-B, C-D');
  await expect(page.getByTestId('gt-error')).toHaveCount(0);
  await expect(page.getByTestId('gt-connected')).toHaveText('Not connected: 2 components, {A, B}, {C, D}.');
  await expect(page.getByTestId('gt-euler-reason')).toHaveText('The edges lie in more than one component, so no single walk can use them all.');
  await page.getByTestId('gt-edges').fill('A-B, B-C, C-A, D');
  await expect(page.getByTestId('gt-answer')).toHaveText('4 vertices, 3 edges, chromatic number 3');
  await expect(page.getByTestId('gt-euler')).toHaveText('Euler circuit: yes');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=handshake&seed=7');
  const set = practiceSet(7, 5, ['handshake']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Handshake lemma');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
