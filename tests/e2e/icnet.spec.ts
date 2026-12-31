import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The interconnection networks lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Interconnection networks lab: figures, routes, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('e-cube');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 821');
  await page.getByTestId('lab-interconnection').click();
  await expect(page).toHaveURL(/\/lab\/icnet$/);

  await expect(page.getByTestId('icn-answer')).toHaveText('4-dimensional hypercube: 16 nodes, 32 links, diameter 4, bisection width 8. From 0010 to 1101 takes 4 hops.');
  await expect(page.getByTestId('icn-more')).toHaveText('Each node has 4 links; two different nodes are 2.133 hops apart on average.');
  await expect(page.getByTestId('lab-note')).toHaveText('Start at 0010. 0010 XOR 1101 = 1111: 4 bits differ, so the route has 4 hops.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Hop 4: flip bit 3 to 1101. Arrived.');
  await expect(page.getByTestId('icn-route')).toHaveText('Route: 0010 → 0011 → 0001 → 0101 → 1101');
  await expect(page.getByTestId('icn-table')).toContainText('Torus');
  await both(page, '/lab/icnet hypercube', findings);
  await page.getByTestId('icn-example-2').click();
  await expect(page.getByTestId('icn-answer')).toHaveText('4 × 4 torus: 16 nodes, 32 links, diameter 4, bisection width 8. From (0, 0) to (3, 3) takes 2 hops.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Hop 2: up over the wrap-around link to (3, 3). Arrived.');
  await both(page, '/lab/icnet torus', findings);
  await page.getByTestId('icn-example-1').click();
  await expect(page.getByTestId('icn-more')).toHaveText('Each node has 2 to 4 links; two different nodes are 2.667 hops apart on average.');

  // Mistakes keep the last answer.
  await page.getByTestId('icn-to').fill('16');
  await expect(page.getByTestId('icn-error')).toContainText('The destination must be a node number from 0 to 15.');
  await expect(page.getByTestId('icn-answer')).toContainText('4 × 4 mesh');
  await page.getByTestId('icn-to').fill('5');
  await expect(page.getByTestId('icn-error')).toHaveCount(0);
  await expect(page.getByTestId('icn-answer')).toContainText('From (0, 0) to (1, 1) takes 2 hops.');
  await page.getByTestId('icn-kind-ring').click();
  await page.getByTestId('icn-size').fill('8');
  await expect(page.getByTestId('icn-answer')).toContainText('Ring of 8: 8 nodes, 8 links, diameter 4, bisection width 2.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=icnet&seed=7');
  const set = practiceSet(7, 5, ['icnet']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Interconnection networks');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
