import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The solids of revolution lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Solids of revolution lab: discs, shells, a sign change, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('shells');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 519');
  await page.getByTestId('lab-solids').click();
  await expect(page).toHaveURL(/\/lab\/revolve$/);

  // A cone: f = x on [0, 1] about the x-axis.
  await expect(page.getByTestId('sol-answer')).toHaveText('About the x-axis by discs: V = 0.3333π = 1.047 cubic units; curved surface S = 4.443 square units; arc length L = 1.414.');
  await expect(page.getByTestId('sol-area')).toHaveText('Region: area 0.5, centroid 0.3333 from the x-axis.');
  await expect(page.getByTestId('sol-line-1')).toHaveText('Disc method: a slice at x is a disc of radius |f(x)|, so V = π ∫ f(x)² dx with f(x)² = x².');
  await both(page, '/lab/revolve cone', findings);

  await page.getByTestId('sol-example-1').click();
  await expect(page.getByTestId('sol-answer')).toHaveText('About the y-axis by shells: V = 8π = 25.13 cubic units; curved surface S = 36.18 square units; arc length L = 4.647.');
  await expect(page.getByTestId('sol-line-2')).toHaveText('∫ x |f(x)| dx from 0 to 2 = 4, so V = 2π × 4 = 8π = 25.13.');
  await both(page, '/lab/revolve shells', findings);

  await page.getByTestId('sol-example-4').click();
  await expect(page.getByTestId('sol-line-3')).toHaveText('f changes sign at x = 1, so the area is added piece by piece: A = ∫ |f(x)| dx = 2.');
  await page.getByTestId('sol-axis-y').click();
  await expect(page.getByTestId('sol-answer')).toHaveText('About the y-axis by shells: V = 5π = 15.71 cubic units; curved surface S = 36.18 square units; arc length L = 4.647.');

  // Mistakes keep the last answer.
  await page.getByTestId('sol-a').fill('−1');
  await expect(page.getByTestId('sol-error')).toHaveText('For the y-axis keep a ≥ 0, so the region lies on one side of the axis. Showing the last answer that worked.');
  await expect(page.getByTestId('sol-answer')).toContainText('V = 5π = 15.71');
  await page.getByTestId('sol-axis-x').click();
  await expect(page.getByTestId('sol-error')).toHaveCount(0);
  await expect(page.getByTestId('sol-answer')).toContainText('V = 3.6π = 11.31 cubic units');
  await page.getByTestId('sol-poly').fill('x^5');
  await expect(page.getByTestId('sol-error')).toHaveText('Use powers of x up to x^4. Showing the last answer that worked.');
  await expect(page.getByTestId('sol-answer')).toContainText('V = 3.6π = 11.31 cubic units');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=revolve&seed=7');
  const set = practiceSet(7, 5, ['revolve']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Solids of revolution');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
