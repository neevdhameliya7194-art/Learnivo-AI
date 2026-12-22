import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The software metrics lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('software metrics lab: COCOMO in three modes, cyclomatic complexity three ways, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('cocomo');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 2 of 512');
  await page.getByTestId('lab-software').click();
  await expect(page).toHaveURL(/\/lab\/swmetrics$/);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('Software engineering');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 32 of 512');
  await page.getByTestId('lab-software').click();

  await expect(page.getByTestId('sw-answer')).toHaveText('91.33 person-months over 13.9 months');
  await expect(page.getByTestId('sw-line-effort')).toHaveText('Effort E = a × KLOC^b = 2.4 × 32^1.05 = 91.33 person-months');
  await expect(page.getByTestId('sw-line-time')).toHaveText('Development time D = c × E^d = 2.5 × 91.33^0.38 = 13.9 months');
  await expect(page.getByTestId('sw-line-people')).toHaveText('Average staff = E/D = 91.33/13.9 = 6.57 people');
  await expect(page.getByTestId('sw-line-productivity')).toHaveText('Productivity = size/E = 32000/91.33 = 350.37 lines per person-month');
  await expect(page.getByTestId('sw-compare')).toContainText('145.51');
  await expect(page.getByTestId('sw-compare')).toContainText('230.4');
  await both(page, '/lab/swmetrics cocomo', findings);

  await page.getByTestId('sw-mode-semidetached').click();
  await expect(page.getByTestId('sw-answer')).toHaveText('145.51 person-months over 14.29 months');
  await expect(page.getByTestId('sw-about')).toContainText('Semi-detached: A team of mixed experience');
  await page.getByTestId('sw-size-400').click();
  await page.getByTestId('sw-mode-embedded').click();
  await expect(page.getByTestId('sw-answer')).toHaveText('4772.81 person-months over 37.6 months');
  await expect(page.getByTestId('sw-line-people')).toHaveText('Average staff = E/D = 4772.81/37.6 = 126.95 people');
  await page.getByTestId('sw-kloc').fill('2.5');
  await page.getByTestId('sw-mode-organic').click();
  await expect(page.getByTestId('sw-answer')).toHaveText('6.28 person-months over 5.03 months');

  // Mistakes keep the last answer.
  await page.getByTestId('sw-kloc').fill('0');
  await expect(page.getByTestId('sw-error')).toContainText('Type the size in thousands of lines of code (KLOC) as a positive number, like 32.');
  await expect(page.getByTestId('sw-answer')).toHaveText('6.28 person-months over 5.03 months');
  await page.getByTestId('sw-kloc').fill('200000');
  await expect(page.getByTestId('sw-error')).toContainText('Use a size of at most 100,000 KLOC.');
  await page.getByTestId('sw-kloc').fill('10');
  await expect(page.getByTestId('sw-error')).toHaveCount(0);
  await expect(page.getByTestId('sw-answer')).toHaveText('26.93 person-months over 8.74 months');

  await page.getByTestId('sw-tool-flow').click();
  await expect(page.getByTestId('sw-answer')).toHaveText('Cyclomatic complexity V(G) = 3');
  await expect(page.getByTestId('sw-counts')).toHaveText('8 edges, 7 nodes, 1 connected part.');
  await expect(page.getByTestId('sw-edge-line')).toHaveText('V(G) = E − N + 2P = 8 − 7 + 2 × 1 = 3');
  await expect(page.getByTestId('sw-decision-line')).toHaveText('Decision nodes: 2, 3. V(G) = decisions + 1 = 2 + 1 = 3');
  await expect(page.getByTestId('sw-region-line')).toHaveText('If the graph is drawn without crossing edges, it has 3 regions: 2 enclosed, plus the outside.');
  await expect(page.getByTestId('sw-paths')).toHaveText('3 linearly independent paths: a basis-path test set needs at most 3 test cases to cover every edge.');
  await expect(page.getByTestId('sw-risk')).toHaveText('Usual reading of the value: 1 to 10: simple, low risk.');
  await both(page, '/lab/swmetrics flow', findings);

  await page.getByTestId('sw-graph-1').click();
  await expect(page.getByTestId('sw-answer')).toHaveText('Cyclomatic complexity V(G) = 1');
  await expect(page.getByTestId('sw-decision-line')).toHaveText('Decision nodes: none. V(G) = decisions + 1 = 0 + 1 = 1');
  await expect(page.getByTestId('sw-region-line')).toHaveText('Drawn on paper, the graph encloses no area: the only region is the outside.');
  await page.getByTestId('sw-graph-2').click();
  await expect(page.getByTestId('sw-decision-line')).toHaveText('Decision nodes: s (3 ways out, counts as 2). V(G) = decisions + 1 = 2 + 1 = 3');
  await page.getByTestId('sw-graph-3').click();
  await expect(page.getByTestId('sw-answer')).toHaveText('Cyclomatic complexity V(G) = 4');
  await expect(page.getByTestId('sw-edge-line')).toHaveText('V(G) = E − N + 2P = 10 − 8 + 2 × 1 = 4');

  // Two exits and two separate parts are explained.
  await page.getByTestId('sw-edges').fill('1-2, 1-3');
  await expect(page.getByTestId('sw-paths')).toContainText('This graph has 2 exit nodes.');
  await page.getByTestId('sw-edges').fill('1->2, 3->4');
  await expect(page.getByTestId('sw-answer')).toHaveText('Cyclomatic complexity V(G) = 2');
  await expect(page.getByTestId('sw-counts')).toHaveText('2 edges, 4 nodes, 2 connected parts.');
  await expect(page.getByTestId('sw-region-line')).toHaveText('Counting regions applies to a single connected graph.');
  await page.getByTestId('sw-edges').fill('1-2, 1-2');
  await expect(page.getByTestId('sw-error')).toContainText('The edge 1-2 is listed twice.');
  await expect(page.getByTestId('sw-answer')).toHaveText('Cyclomatic complexity V(G) = 2');
  await page.getByTestId('sw-edges').fill('1=2');
  await expect(page.getByTestId('sw-error')).toContainText('"1=2" is not an edge. Write it as 1-2 or A->B.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('2 topics chosen.');
  await page.goto('/lab/practice?topic=cocomo,cyclomatic&seed=9');
  const set = practiceSet(9, 5, ['cocomo', 'cyclomatic']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText(q.name);
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
