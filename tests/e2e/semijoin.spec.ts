import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The semijoin lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('semijoin lab: three plans, when the semijoin loses, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('semijoin');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 511');
  await page.getByTestId('lab-semijoin').click();
  await expect(page).toHaveURL(/\/lab\/semijoin$/);

  await expect(page.getByTestId('sj-answer')).toHaveText(
    'The semijoin sends 320 bytes (20 for π_A(S) + 300 for the 3 of 10 R tuples that match), against 1000 to ship R and 884 to ship S and the 4-tuple result. Cheapest: semijoin R ⋉ S first, saving 564 bytes on the next best.',
  );
  await expect(page.getByTestId('sj-plans')).toContainText('Ship S to site 1 and the result back: S to site 1 6 × 50 = 300, then R ⋈ S to site 2 4 × 146 = 584. Total 884 bytes.');
  await both(page, '/lab/semijoin semijoin wins', findings);

  await page.getByTestId('sj-example-1').click();
  await expect(page.getByTestId('sj-answer')).toHaveText(
    'The semijoin sends 90 bytes (30 for π_A(S) + 60 for the 3 of 3 R tuples that match), against 60 to ship R and 2460 to ship S and the 6-tuple result. Cheapest: ship R to site 2, saving 30 bytes on the next best.',
  );
  await page.getByTestId('sj-example-2').click();
  await expect(page.getByTestId('sj-answer')).toHaveText(
    'The semijoin sends 408 bytes (8 for π_A(S) + 400 for the 4 of 12 R tuples that match), against 1200 to ship R and 624 to ship S and the 4-tuple result. Cheapest: semijoin R ⋉ S first, saving 216 bytes on the next best.',
  );
  await both(page, '/lab/semijoin employees', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('sj-wa').fill('50');
  await expect(page.getByTestId('sj-error')).toHaveText('The join attribute cannot be wider than a tuple of R or S. Showing the last answer that worked.');
  await expect(page.getByTestId('sj-answer')).toContainText('sends 408 bytes');
  await page.getByTestId('sj-wa').fill('40');
  await expect(page.getByTestId('sj-error')).toHaveCount(0);
  await expect(page.getByTestId('sj-answer')).toContainText('The semijoin sends 480 bytes (80 for π_A(S) + 400');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=semijoin&seed=7');
  const set = practiceSet(7, 5, ['semijoin']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Semijoin transfer cost');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
