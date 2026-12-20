import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The DBSCAN lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('DBSCAN lab: core, border and noise points, steps, Manhattan, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('dbscan');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 423');
  await page.getByTestId('lab-dbscan').click();
  await expect(page).toHaveURL(/\/lab\/dbscan$/);

  await expect(page.getByTestId('db-answer')).toHaveText('2 clusters: C1 = {P1, P2, P3, P10, P11, P12}, C2 = {P4, P5, P6, P7, P8}. 3 core, 8 border, 1 noise (P9).');
  await expect(page.getByTestId('lab-note')).toHaveText('1. P1 has 3 points within ε (P1, P2, P10), fewer than MinPts = 4, and no cluster has reached it: noise for now.');
  for (let i = 0; i < 4; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText("5. P11 joins cluster 1. It has 4 points within ε (P2, P10, P11, P12), so it is a core point too and adds P10, P12 to the cluster's queue.");
  await expect(page.getByTestId('db-table')).toContainText('P4 P5 P6 P7 P8');
  await both(page, '/lab/dbscan twelve points', findings);

  await page.getByTestId('db-example-2').click();
  await expect(page.getByTestId('db-answer')).toHaveText('2 clusters: C1 = {P1, P2, P3, P4}, C2 = {P5, P6, P7}. 5 core, 2 border, 1 noise (P8).');
  await both(page, '/lab/dbscan manhattan', findings);

  await page.getByTestId('db-example-1').click();
  await expect(page.getByTestId('db-answer')).toHaveText('2 clusters: C1 = {P1, P2, P3}, C2 = {P4, P5, P6}. 2 core, 4 border, 1 noise (P7).');
  await expect(page.getByTestId('lab-note')).toHaveText('1. P1 has 2 points within ε (P1, P2), fewer than MinPts = 3, and no cluster has reached it: noise for now.');

  // Mistakes keep the last answer.
  await page.getByTestId('db-eps').fill('0');
  await expect(page.getByTestId('db-error')).toHaveText('ε (the neighbourhood radius) must be a number above 0. Showing the last answer that worked.');
  await expect(page.getByTestId('db-answer')).toContainText('2 core, 4 border, 1 noise (P7).');
  await page.getByTestId('db-eps').fill('2');
  await expect(page.getByTestId('db-error')).toHaveCount(0);
  await expect(page.getByTestId('db-answer')).toHaveText('2 clusters: C1 = {P1, P2, P3}, C2 = {P4, P5, P6}. 6 core, 0 border, 1 noise (P7).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=dbscan&seed=7');
  const set = practiceSet(7, 5, ['dbscan']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('DBSCAN clustering');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
