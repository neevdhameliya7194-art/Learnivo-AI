import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The bipartite matching lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test("Hall's theorem lab: augmenting paths, the failing set, König cover, mistakes and practice", async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('marriage');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 549');
  await page.getByTestId('lab-bipartite').click();
  await expect(page).toHaveURL(/\/lab\/hall$/);

  await expect(page.getByTestId('hl-answer')).toHaveText("Every left vertex is matched: A–Y, B–X, C–W, D–Z (4 edges). Hall's condition holds: every set of k left vertices has at least k neighbours.");
  await expect(page.getByTestId('lab-note')).toHaveText('1. A: X is free, so match A–X. The matching has 1 edge.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('4. D: augmenting path D–Z–B–X–A–Y–C–W ends at the free vertex W. Flip it: D–Z, B–X, A–Y, C–W are now matched. The matching has 4 edges.');
  await expect(page.getByTestId('hl-cover')).toHaveText('Minimum vertex cover (König): {A, B, C, D}, 4 vertices, the same as the 4 matched edges.');
  await both(page, '/lab/hall perfect matching', findings);

  await page.getByTestId('hl-example-1').click();
  await expect(page.getByTestId('hl-answer')).toHaveText("The largest matching has 3 edges: A–X, B–Y, D–Z; C is left unmatched. Hall's condition fails: {A, C} has 2 vertices but only 1 neighbour {X}, a deficiency of 1.");
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('3. C: no augmenting path. Every alternating route reaches only {X}, all matched, so C stays unmatched.');
  await expect(page.getByTestId('hl-table')).toContainText('{A, C}');
  await expect(page.getByTestId('hl-cover')).toHaveText('Minimum vertex cover (König): {B, D, X}, 3 vertices, the same as the 3 matched edges.');
  await page.getByTestId('lab-next').click();
  await both(page, '/lab/hall fails', findings);

  await page.getByTestId('hl-example-3').click();
  await expect(page.getByTestId('hl-answer')).toHaveText("The largest matching has 4 edges: J1–W2, J2–W1, J3–W3, J5–W4; J4 is left unmatched. Hall's condition fails: {J1, J2, J3, J4} has 4 vertices but only 3 neighbours {W1, W2, W3}, a deficiency of 1.");

  // Mistakes keep the last answer.
  await page.getByTestId('hl-graph').fill('A: X Y\nB: A');
  await expect(page.getByTestId('hl-error')).toHaveText('A is on both sides. A bipartite graph needs different names on the left and the right. Showing the last answer that worked.');
  await expect(page.getByTestId('hl-answer')).toContainText('J4 is left unmatched');
  await page.getByTestId('hl-graph').fill('A: X Y\nB: X\nC: Y');
  await expect(page.getByTestId('hl-error')).toHaveCount(0);
  await expect(page.getByTestId('hl-answer')).toHaveText("The largest matching has 2 edges: A–Y, B–X; C is left unmatched. Hall's condition fails: {A, B, C} has 3 vertices but only 2 neighbours {X, Y}, a deficiency of 1.");

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=hall&seed=7');
  const set = practiceSet(7, 5, ['hall']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText("Bipartite matching and Hall's theorem");
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
