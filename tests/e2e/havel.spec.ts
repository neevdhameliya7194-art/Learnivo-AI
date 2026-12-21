import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Havel–Hakimi lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Havel–Hakimi lab: graphic sequences, the graph built, failures, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('havel');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 478');
  await page.getByTestId('lab-graphic').click();
  await expect(page).toHaveURL(/\/lab\/havel$/);

  await expect(page.getByTestId('hh-answer')).toHaveText('Graphic: 3, 3, 2, 2, 1, 1 is the degree sequence of a simple graph with 6 vertices and 6 edges.');
  await expect(page.getByTestId('lab-note')).toHaveText('Start: sorted, the degrees are 3, 3, 2, 2, 1, 1.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('1. Take v1 (degree 3) and join it to v2, v3, v4, the 3 vertices with the next largest degrees; each loses 1. Left: 2, 1, 1, 1, 1.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('3. Take v5 (degree 1) and join it to v6, the vertex with the next largest degree; each loses 1. Left: 0, 0, 0. All degrees are used up: graphic.');
  await expect(page.getByTestId('hh-table')).toContainText('1 1 0 0');
  await both(page, '/lab/havel graphic', findings);

  await page.getByTestId('hh-example-1').click();
  await expect(page.getByTestId('hh-answer')).toHaveText('Not graphic: v2 still needs 3 neighbours, but only 1 other vertex has degree left.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('2. Take v2 (degree 3): v2 still needs 3 neighbours, but only 1 other vertex has degree left. Not graphic.');
  await expect(page.getByTestId('hh-eg')).toContainText('no');
  await both(page, '/lab/havel runs out', findings);

  await page.getByTestId('hh-example-2').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Start: The degrees add up to 9, an odd number, but every edge adds 2 to the total (handshake lemma). Not graphic.');

  // Mistakes keep the last answer.
  await page.getByTestId('hh-degrees').fill('3 3 -1');
  await expect(page.getByTestId('hh-error')).toContainText('A degree cannot be negative.');
  await expect(page.getByTestId('hh-answer')).toContainText('an odd number');
  await page.getByTestId('hh-degrees').fill('2 2 2');
  await expect(page.getByTestId('hh-error')).toHaveCount(0);
  await expect(page.getByTestId('hh-answer')).toHaveText('Graphic: 2, 2, 2 is the degree sequence of a simple graph with 3 vertices and 3 edges.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=havel&seed=7');
  const set = practiceSet(7, 5, ['havel']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Graphic sequences (Havel–Hakimi)');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
