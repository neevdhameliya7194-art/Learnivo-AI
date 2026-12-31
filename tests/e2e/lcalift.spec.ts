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

test('Lowest common ancestor lab: lifting, jumping, the table, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('ancestor lifting');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 801');
  await page.getByTestId('lab-lowest').click();
  await expect(page).toHaveURL(/\/lab\/lcalift$/);

  await expect(page.getByTestId('lc-answer')).toHaveText('The lowest common ancestor of H and I is B. The path between them has 6 edges.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('2. Jump 2 levels up: H → F, at depth 3.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('6. D and E are different but have the same parent, B. That is the answer.');
  await expect(page.getByTestId('lc-distance')).toHaveText('Distance: depth 5 + depth 3 − 2 × depth 1 = 6.');
  await both(page, '/lab/lcalift two branches', findings);
  await page.getByTestId('lc-example-1').click();
  await expect(page.getByTestId('lc-answer')).toContainText('of B and G is B.');
  await both(page, '/lab/lcalift one above', findings);
  await page.getByTestId('lc-example-2').click();
  await expect(page.getByTestId('lc-answer')).toContainText('of H and P is B. The path between them has 11 edges.');
  await both(page, '/lab/lcalift long chain', findings);
  // Mistakes keep the last answer.
  await page.getByTestId('lc-v').fill('Z');
  await expect(page.getByTestId('lc-error')).toHaveText('"Z" is not a node of this tree. Showing the last answer that worked.');
  await expect(page.getByTestId('lc-answer')).toContainText('of H and P is B.');
  await page.getByTestId('lc-v').fill('E');
  await expect(page.getByTestId('lc-error')).toHaveCount(0);
  await expect(page.getByTestId('lc-answer')).toHaveText('The lowest common ancestor of H and E is E. The path between them has 3 edges.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=lcalift&seed=7');
  const set = practiceSet(7, 5, ['lcalift']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Lowest common ancestor');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
