import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// This lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Line integral lab: pieces, Green’s theorem, direction, path independence, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('green’s theorem line integrals');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 580');
  await page.getByTestId('lab-line').click();
  await expect(page).toHaveURL(/\/lab\/greens$/);

  await expect(page.getByTestId('ge-answer')).toHaveText('Around the closed path, ∮ P dx + Q dy = 12. Green’s theorem agrees.');
  await expect(page.getByTestId('ge-line').nth(5)).toHaveText('Green’s theorem: ∬ (2) dA = 12. That is the line integral again.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Piece 2, from (3, 0) to (3, 2): 6. Sum so far: 6.');
  await both(page, '/lab/greens rectangle', findings);
  await page.getByTestId('ge-example-1').click();
  await expect(page.getByTestId('ge-line').nth(2)).toHaveText('Pieces: 0, 2 and −3/2. Together: 1/2.');
  await page.getByTestId('ge-example-2').click();
  await expect(page.getByTestId('ge-answer')).toHaveText('Around the closed path, ∮ P dx + Q dy = −4. Green’s theorem agrees.');
  await expect(page.getByTestId('ge-line').nth(5)).toHaveText('Green’s theorem: ∬ (y) dA = 4. The path goes clockwise, so the line integral is minus this: −4.');
  await page.getByTestId('ge-example-3').click();
  await expect(page.getByTestId('ge-answer')).toHaveText('Along the path, ∫ P dx + Q dy = 5. Every other path between these ends gives the same.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Piece 3, from (1, 2) to (2, 1): −5. Sum so far: 5.');
  await both(page, '/lab/greens open path', findings);
  await page.getByTestId('ge-path').fill('0,0 2,1');
  await expect(page.getByTestId('ge-answer')).toHaveText('Along the path, ∫ P dx + Q dy = 5. Every other path between these ends gives the same.');

  // Mistakes keep the last answer.
  await page.getByTestId('ge-closed').click();
  await expect(page.getByTestId('ge-error')).toHaveText('A closed path needs at least 3 points. Showing the last answer that worked.');
  await page.getByTestId('ge-path').fill('0,0 2,2 2,0 0,2');
  await expect(page.getByTestId('ge-error')).toHaveText('The closed path touches or crosses itself. Green’s theorem here needs one simple region. Showing the last answer that worked.');
  await expect(page.getByTestId('ge-answer')).toHaveText('Along the path, ∫ P dx + Q dy = 5. Every other path between these ends gives the same.');
  await page.getByTestId('ge-path').fill('0,0 2,0 2,2 0,2');
  await expect(page.getByTestId('ge-error')).toHaveCount(0);
  await expect(page.getByTestId('ge-answer')).toHaveText('Around the closed path, ∮ P dx + Q dy = 0. Green’s theorem agrees.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=greens&seed=7');
  const set = practiceSet(7, 5, ['greens']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Line integrals and Green’s theorem');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
