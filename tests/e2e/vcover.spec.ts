import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Vertex cover lab: own choice, exact answer, quick method, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('fewest vertices');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 817');
  await page.getByTestId('lab-vertex').click();
  await expect(page).toHaveURL(/\/lab\/vcover$/);

  await expect(page.getByTestId('vco-answer')).toHaveText('The smallest vertex cover has 3 vertices: A, C, E. The other 3 (B, D, F) form a largest independent set.');
  await expect(page.getByTestId('vco-ways')).toHaveText('4 different covers have this size. This is the first in the alphabet.');
  await page.getByTestId('vco-pick-B').click();
  await page.getByTestId('vco-pick-E').click();
  await expect(page.getByTestId('vco-mine')).toHaveText('2 chosen. 1 edge not covered: C-D.');
  await page.getByTestId('vco-pick-D').click();
  await expect(page.getByTestId('vco-mine')).toHaveText('3 chosen, and every edge is covered. No cover is smaller.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('A-B is not covered. Take both A and B.');
  await both(page, '/lab/vcover six rooms', findings);
  await page.getByTestId('vco-example-1').click();
  await expect(page.getByTestId('vco-mine')).toHaveText('0 chosen. 5 edges not covered: A-B, A-C, A-D, A-E, A-F.');
  await expect(page.getByTestId('vco-quick')).toHaveText('It ends with 2 vertices. The best is 1, and this method never takes more than twice the best.');
  await page.getByTestId('vco-example-3').click();
  await expect(page.getByTestId('vco-answer')).toHaveText('The smallest vertex cover has 6 vertices: A, B, D, H, I, J. The other 4 (C, E, F, G) form a largest independent set.');
  // Mistakes keep the last answer.
  await page.getByTestId('vco-edges').fill('A-A');
  await expect(page.getByTestId('vco-error')).toHaveText('The edge A-A joins a vertex to itself. Showing the last answer that worked.');
  await expect(page.getByTestId('vco-answer')).toContainText('has 6 vertices');
  await page.getByTestId('vco-example-3').click();
  await expect(page.getByTestId('vco-error')).toHaveCount(0);
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/vcover Petersen', findings);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=vcover&seed=7');
  const set = practiceSet(7, 5, ['vcover']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Vertex cover and independent sets');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
