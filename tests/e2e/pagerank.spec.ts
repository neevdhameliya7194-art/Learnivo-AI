import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The PageRank lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('PageRank lab: classic web, dangling page, iterations, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('pagerank');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 329');
  await page.getByTestId('lab-pagerank').click();
  await expect(page).toHaveURL(/\/lab\/pagerank$/);

  await expect(page.getByTestId('pr-answer')).toHaveText('C ranks highest: C 0.3974, A 0.3878, B 0.2148 (d = 0.85, 53 iterations).');
  await expect(page.getByTestId('pr-line').nth(3)).toHaveText('Iteration 1: A: 0.05 + 0.85 × (0.3333/1) = 0.3333; B: 0.05 + 0.85 × (0.3333/2) = 0.1917; C: 0.05 + 0.85 × (0.3333/2 + 0.3333/1) = 0.475');
  await expect(page.getByTestId('pr-line').nth(5)).toHaveText('Final ranks: C 0.3974, A 0.3878, B 0.2148; in the (1 − d) + d × Σ form, which adds up to N, multiply by 3: C 1.192, A 1.163, B 0.6444');
  await expect(page.getByTestId('lab-note')).toHaveText('Start: every page has 1/3 = 0.3333.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Iteration 1: A 0.3333, B 0.1917, C 0.475. Largest change 0.1417.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toContainText('Iteration 53 (converged): A 0.3878, B 0.2148, C 0.3974.');
  await both(page, '/lab/pagerank classic', findings);

  await page.getByTestId('pr-example-1').click();
  await expect(page.getByTestId('pr-answer')).toHaveText('C ranks highest: C 0.4572, B 0.2162, A 0.1919, D 0.1347 (d = 0.85, 32 iterations).');
  await expect(page.getByTestId('pr-line').nth(2)).toHaveText('Dangling page (no links out): C. Its rank is shared equally by all 4 pages, so the ranks still add up to 1');
  await both(page, '/lab/pagerank dangling', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('pr-links').fill('A→B, B→B');
  await expect(page.getByTestId('pr-error')).toContainText('A page linking to itself (B→B) is not counted in PageRank; remove it.');
  await expect(page.getByTestId('pr-answer')).toHaveText('C ranks highest: C 0.4572, B 0.2162, A 0.1919, D 0.1347 (d = 0.85, 32 iterations).');
  await page.getByTestId('pr-example-2').click();
  await expect(page.getByTestId('pr-error')).toHaveCount(0);
  await expect(page.getByTestId('pr-answer')).toHaveText('H ranks highest: H 0.4757, A 0.2322, B 0.2322, C 0.03, D 0.03 (d = 0.85, 167 iterations).');
  await page.getByTestId('pr-d').fill('1');
  await expect(page.getByTestId('pr-error')).toContainText('Keep the damping factor d between 0 and 0.99.');
  await page.getByTestId('pr-d').fill('0.85');
  await expect(page.getByTestId('pr-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=pagerank&seed=7');
  const set = practiceSet(7, 5, ['pagerank']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('PageRank');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
