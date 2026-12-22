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

test('Package coupling lab: instability, abstractness, main sequence, cycles, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('afferent');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 553');
  await page.getByTestId('lab-package').click();
  await expect(page).toHaveURL(/\/lab\/pkgmetrics$/);

  await expect(page.getByTestId('pk-answer')).toHaveText('Store is farthest from the main sequence: D = 0.567. The average distance is 0.213.');
  await expect(page.getByTestId('pk-note')).toContainText('Store: Ca = 2, Ce = 1, I = 0.333, A = 1/10 = 0.1, D = |0.1 + 0.333 − 1| = 0.567. Zone of pain');
  await page.getByTestId('pk-pick-Core').click();
  await expect(page.getByTestId('pk-note')).toContainText('Core: Ca = 3, Ce = 0, I = 0, A = 6/8 = 0.75, D = |0.75 + 0 − 1| = 0.25. It is close to the main sequence');
  await expect(page.getByTestId('pk-sdp')).toHaveText('Stable dependencies principle holds: no package uses one that is less stable than itself.');
  await both(page, '/lab/pkgmetrics shop', findings);

  await page.getByTestId('pk-example-1').click();
  await expect(page.getByTestId('pk-answer')).toContainText('Database is farthest from the main sequence: D = 1.');
  await both(page, '/lab/pkgmetrics pain', findings);
  await page.getByTestId('pk-example-2').click();
  await expect(page.getByTestId('pk-cycles')).toHaveText('Circular dependency: Student, Course, Marks. These can only be built, tested and released together.');

  // Mistakes keep the last answer.
  await page.getByTestId('pk-text').fill('A 0/2 -> C\nB 1/1');
  await expect(page.getByTestId('pk-error')).toHaveText('A uses C, but C has no line of its own. Showing the last answer that worked.');
  await expect(page.getByTestId('pk-cycles')).toContainText('Student, Course, Marks');
  await page.getByTestId('pk-text').fill('A 0/2 -> B\nB 1/1');
  await expect(page.getByTestId('pk-error')).toHaveCount(0);
  await expect(page.getByTestId('pk-answer')).toHaveText('Every package lies exactly on the main sequence, A + I = 1.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=pkgmetrics&seed=7');
  const set = practiceSet(7, 5, ['pkgmetrics']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Package metrics');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
