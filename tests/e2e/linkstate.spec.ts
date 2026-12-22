import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The link-state routing lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Link-state routing lab: Dijkstra table, forwarding table, ties, unreachable routers, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('ospf');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 502');
  await page.getByTestId('lab-link-state').click();
  await expect(page).toHaveURL(/\/lab\/linkstate$/);

  await expect(page.getByTestId('ls-answer')).toHaveText('Least costs from u: x 1, v 2, y 2, w 3, z 4. Forwarding table of u: v → v; w, x, y, z → x.');
  await expect(page.getByTestId('lab-note')).toHaveText('0. Start: N′ = {u}. Neighbours of u get the link cost (D(v) = 2, D(w) = 5, D(x) = 1); every other router starts at ∞.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('1. x has the least cost outside N′, D(x) = 1, so x joins N′. Through x: D(v) stays 2; D(w) 5 → 4 via x; D(y) ∞ → 2 via x.');
  await expect(page.getByTestId('ls-table')).toContainText('uxvywz');
  await expect(page.getByTestId('ls-forwarding')).toContainText('u→x→y→z');
  await both(page, '/lab/linkstate textbook', findings);

  await page.getByTestId('ls-example-1').click();
  await expect(page.getByTestId('ls-answer')).toHaveText('Least costs from A: C 1, B 3, D 8, E 11. Forwarding table of A: B, C, D, E → C.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('2. B has the least cost outside N′, D(B) = 3, so B joins N′. Through B: D(D) 9 → 8 via B.');

  await page.getByTestId('ls-example-2').click();
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('2. b has the least cost outside N′, D(b) = 1, so b joins N′. Through b: D(t) stays 2 (a tie through b is ignored).');
  await both(page, '/lab/linkstate ties', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ls-source').fill('q');
  await expect(page.getByTestId('ls-error')).toContainText('Router "q" is not in any link.');
  await expect(page.getByTestId('ls-answer')).toContainText('Least costs from s:');
  await page.getByTestId('ls-links').fill('a-b 1, c-d 2');
  await page.getByTestId('ls-source').fill('a');
  await expect(page.getByTestId('ls-error')).toHaveCount(0);
  await expect(page.getByTestId('ls-answer')).toHaveText('Least costs from a: b 1. Forwarding table of a: b → b. Not reachable: c, d.');
  await expect(page.getByTestId('ls-forwarding')).toContainText('no path');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=linkstate&seed=7');
  const set = practiceSet(7, 5, ['linkstate']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Link-state routing');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
