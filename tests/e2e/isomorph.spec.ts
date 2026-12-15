import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The graph isomorphism lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Graph isomorphism lab: a mapping, invariants that differ or agree, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('relabelled');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 291');
  await page.getByTestId('lab-isomorphism').click();
  await expect(page).toHaveURL(/\/lab\/isomorph$/);

  await expect(page.getByTestId('iso-answer')).toHaveText('G and H are isomorphic: A→1, B→3, C→2, D→4 keeps every edge. There are 8 isomorphisms in all.');
  await expect(page.getByTestId('lab-note')).toHaveText('1. A (degree 2) → 1 (degree 2). Neighbours of A: B, D, which map to 3, 4; neighbours of 1: 3, 4.');
  await expect(page.getByTestId('iso-edges')).toContainText('2-4');
  await expect(page.getByTestId('iso-search')).toHaveText('Pairings that match degrees: 24. Pairings that also keep every edge: 8.');
  await both(page, '/lab/isomorph isomorphic', findings);

  await page.getByTestId('iso-example-2').click();
  await expect(page.getByTestId('iso-answer')).toHaveText('G and H are not isomorphic: they have different numbers of triangles (2 against 0).');
  await expect(page.getByTestId('iso-invariants')).toContainText('NO');
  await expect(page.getByTestId('iso-search')).toHaveCount(0);

  await page.getByTestId('iso-example-3').click();
  await expect(page.getByTestId('iso-answer')).toHaveText('G and H are not isomorphic, even though every invariant agrees: none of the 8 pairings that match degrees keeps every edge.');
  await expect(page.getByTestId('lab-note')).toHaveText('1. No isomorphism exists, so there is no pairing to step through. Vertices of equal degree share a colour.');
  await both(page, '/lab/isomorph invariants agree', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('iso-h').fill('1-2, 2-2');
  await expect(page.getByTestId('iso-error')).toHaveText('Graph H: 2-2 joins a vertex to itself. A simple graph has no loops. Showing the last answer that worked.');
  await expect(page.getByTestId('iso-answer')).toContainText('even though every invariant agrees');
  await page.getByTestId('iso-g').fill('A-B, B-C, C-D');
  await page.getByTestId('iso-h').fill('1-2, 1-3, 1-4');
  await expect(page.getByTestId('iso-error')).toHaveCount(0);
  await expect(page.getByTestId('iso-answer')).toHaveText('G and H are not isomorphic: their degree sequences differ (2, 2, 1, 1 against 3, 1, 1, 1).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=isomorph&seed=7');
  const set = practiceSet(7, 5, ['isomorph']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Graph isomorphism');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
