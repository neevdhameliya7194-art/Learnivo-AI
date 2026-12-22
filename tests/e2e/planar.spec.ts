import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The planar graphs lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test("Planar graphs lab: Euler's formula, girth bounds, mistakes and practice", async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('girth');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 555');
  await page.getByTestId('lab-planar').click();
  await expect(page).toHaveURL(/\/lab\/planar$/);

  await expect(page.getByTestId('pl-answer')).toHaveText('Passes the Euler tests (E = 12 ≤ 2V − 4 = 12), so they cannot rule it out. If it is planar, every drawing has F = E − V + C + 1 = 6 faces.');
  await expect(page.getByTestId('pl-verdict')).toHaveText('Verdict: not decided by Euler’s formula');
  await expect(page.getByTestId('pl-counts')).toHaveText('V = 8, E = 12, C = 1, girth 4.');
  await expect(page.getByTestId('pl-cycle')).toHaveText('A shortest cycle: A → D → C → B → A.');
  await expect(page.getByTestId('pl-faces')).toHaveText('If planar: F = E − V + C + 1 = 12 − 8 + 1 + 1 = 6, so the mean face has 2E ÷ F = 4 edges.');
  await expect(page.getByTestId('pl-tests')).toContainText('E ≤ 2V − 4 = 12');
  await both(page, '/lab/planar cube', findings);

  await page.getByTestId('pl-example-1').click();
  await expect(page.getByTestId('pl-answer')).toHaveText('Not planar: E = 10 is more than 3V − 6 = 9.');
  await expect(page.getByTestId('pl-verdict')).toHaveText('Verdict: not planar');
  await page.getByTestId('pl-example-2').click();
  await expect(page.getByTestId('pl-answer')).toHaveText('Not planar: E = 9 is more than 2V − 4 = 8, the most a planar graph of girth 4 can have.');
  await expect(page.getByTestId('pl-tests')).toContainText('NO');
  await both(page, '/lab/planar K3,3', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('pl-edges').fill('A-A');
  await expect(page.getByTestId('pl-error')).toContainText('A-A joins a vertex to itself.');
  await expect(page.getByTestId('pl-answer')).toContainText('Not planar: E = 9');
  await page.getByTestId('pl-edges').fill('A-B, B-C');
  await expect(page.getByTestId('pl-error')).toHaveCount(0);
  await expect(page.getByTestId('pl-answer')).toHaveText('Planar: a forest has no cycles, so any drawing has F = E − V + C + 1 = 1 face.');
  await expect(page.getByTestId('pl-cycle')).toHaveText('No cycle: the graph is a forest.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=planar&seed=7');
  const set = practiceSet(7, 5, ['planar']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Euler’s formula for planar graphs');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
