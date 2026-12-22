import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The convex hull lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Convex hull lab: Graham scan step by step, pops on right turns and straight lines, collinear points, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('graham');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 545');
  await page.getByTestId('lab-convex').click();
  await expect(page).toHaveURL(/\/lab\/convexhull$/);

  await expect(page.getByTestId('hu-answer')).toHaveText('The convex hull has 6 vertices, anticlockwise P2 → P3 → P4 → P10 → P7 → P1; 4 of the 10 points lie inside or on an edge. Area 43.5, perimeter 24.81.');
  await expect(page.getByTestId('lab-note')).toHaveText('Anchor P2 (6, 0) is the lowest point. Sorted by angle: P3, P4, P10, P9, P5, P6, P7, P1; P8 dropped (a farther point has the same angle).');
  for (let i = 0; i < 4; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('P10 → P9 → P5 turns right, so pop P9; then push P5.');
  await expect(page.getByTestId('hu-stack')).toHaveText('Stack (bottom to top): P2, P3, P4, P10, P5');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('P10 → P6 → P7 is straight, so pop P6; then push P7.');
  await both(page, '/lab/convexhull scan', findings);
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('hu-stack')).toHaveText('Stack (bottom to top): P2, P3, P4, P10, P7, P1');
  await expect(page.getByTestId('hu-vertices')).toHaveText('P2(6, 0) → P3(8, 3) → P4(7, 7) → P10(4, 8) → P7(0, 4) → P1(1, 1)');

  await page.getByTestId('hu-example-2').click();
  await expect(page.getByTestId('hu-answer')).toHaveText('The convex hull has 4 vertices, anticlockwise P1 → P2 → P3 → P4; 3 of the 7 points lie inside or on an edge. Area 16, perimeter 16.');
  await expect(page.getByTestId('lab-note')).toContainText('P6, P5 dropped (a farther point has the same angle).');
  await page.getByTestId('hu-example-3').click();
  await expect(page.getByTestId('hu-answer')).toHaveText('All 4 points lie on one line, so the hull is just the segment P1–P3 (area 0).');
  await both(page, '/lab/convexhull collinear', findings);

  // Typed points, then mistakes keep the last answer.
  await page.getByTestId('hu-points').fill('(0,0); (4,1); (3,3); (5,4); (1,5)');
  await expect(page.getByTestId('hu-answer')).toHaveText('The convex hull has 4 vertices, anticlockwise P1 → P2 → P4 → P5; 1 of the 5 points lies inside or on an edge. Area 16, perimeter 16.51.');
  await page.getByTestId('hu-points').fill('0,0 4,1 0,0');
  await expect(page.getByTestId('hu-error')).toHaveText('P1 and P3 are the same point; type each point once. Showing the last answer that worked.');
  await expect(page.getByTestId('hu-answer')).toContainText('anticlockwise P1 → P2 → P4 → P5');
  await page.getByTestId('hu-points').fill('0,0 4,1');
  await expect(page.getByTestId('hu-error')).toHaveText('Type at least 3 points, such as 0,0 4,0 2,3. Showing the last answer that worked.');
  await page.getByTestId('hu-points').fill('0,0 4,1 2,5');
  await expect(page.getByTestId('hu-error')).toHaveCount(0);
  await expect(page.getByTestId('hu-answer')).toContainText('The convex hull has 3 vertices');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=hull&seed=7');
  const set = practiceSet(7, 5, ['hull']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Convex hull (Graham scan)');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
