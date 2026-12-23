import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The network graph lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Tie-set and cut-set lab: incidence, loop and cut-set matrices, another tree, parallel branches, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('tie-set');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 572');
  await page.getByTestId('lab-tie-set').click();
  await expect(page).toHaveURL(/\/lab\/netgraph$/);

  await expect(page.getByTestId('ng-answer')).toHaveText('4 nodes and 6 branches: a tree has 3 twigs (b1, b2, b3) and leaves 3 links (b4, b5, b6), so there are 3 fundamental loops and 3 fundamental cut-sets. The graph has 16 different trees.');
  await expect(page.getByTestId('ng-selected')).toHaveText('The fundamental loop of link b4: −b1 −b2 +b4.');
  await expect(page.getByTestId('ng-checks')).toHaveText('A·Bᵀ = 0: yes. Q·Bᵀ = 0: yes. Trees = det(A·Aᵀ) = 16.');
  await expect(page.getByTestId('ng-tieset')).toContainText('L b6');
  await page.getByTestId('ng-cut-2').click();
  await expect(page.getByTestId('ng-selected')).toHaveText('The fundamental cut-set of twig b2: +b2 +b4 +b5 +b6.');
  await both(page, '/lab/netgraph bridge', findings);

  await page.getByTestId('ng-example-1').click();
  await expect(page.getByTestId('ng-answer')).toContainText('a tree has 3 twigs (b1, b4, b6) and leaves 3 links (b2, b3, b5)');
  await expect(page.getByTestId('ng-selected')).toHaveText('The fundamental loop of link b2: +b1 +b2 −b4.');
  await page.getByTestId('ng-example-3').click();
  await expect(page.getByTestId('ng-answer')).toHaveText('3 nodes and 5 branches: a tree has 2 twigs (b1, b3) and leaves 3 links (b2, b4, b5), so there are 3 fundamental loops and 2 fundamental cut-sets. The graph has 8 different trees.');
  await page.getByTestId('ng-cut-1').click();
  await expect(page.getByTestId('ng-selected')).toHaveText('The fundamental cut-set of twig b1: +b1 +b2 −b4 −b5.');
  await both(page, '/lab/netgraph parallel', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ng-example-0').click();
  await page.getByTestId('ng-tree').fill('1 2 4');
  await expect(page.getByTestId('ng-error')).toHaveText('Branches 1, 2, 4 make a loop, so they are not a tree. Showing the last answer that worked.');
  await expect(page.getByTestId('ng-answer')).toContainText('a tree has 3 twigs (b1, b2, b3)');
  await page.getByTestId('ng-tree').fill('1 2 5');
  await expect(page.getByTestId('ng-error')).toHaveCount(0);
  await expect(page.getByTestId('ng-answer')).toContainText('a tree has 3 twigs (b1, b2, b5) and leaves 3 links (b3, b4, b6)');
  await page.getByTestId('ng-branches').fill('1-2 2-1');
  await expect(page.getByTestId('ng-error')).toHaveText('The graph is not connected: nodes 3, 4 cannot be reached from node 1. Showing the last answer that worked.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=netgraph&seed=7');
  const set = practiceSet(7, 5, ['netgraph']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Tie-set and cut-set matrices');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
