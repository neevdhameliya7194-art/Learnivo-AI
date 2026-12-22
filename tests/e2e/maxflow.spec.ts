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

test('Maximum flow lab: augmenting paths, undoing flow, minimum cut, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('fulkerson');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 552');
  await page.getByTestId('lab-maximum').click();
  await expect(page).toHaveURL(/\/lab\/maxflow$/);

  await expect(page.getByTestId('mxf-answer')).toHaveText('Maximum flow from S to T = 23.');
  await expect(page.getByTestId('mxf-line').nth(2)).toHaveText('Pipes across the cut: A → C (12), D → C (7), D → T (4). Capacity 12 + 7 + 4 = 23.');
  await expect(page.getByTestId('mxf-path')).toHaveCount(3);
  await expect(page.getByTestId('lab-note')).toHaveText('Start with no flow. Look for a path from S to T with room on every pipe.');
  await page.getByRole('button', { name: 'Next step' }).click();
  await expect(page.getByTestId('lab-note')).toHaveText('Path 1: S → A → C → T. Least room = min(16, 12, 20) = 12. Total flow 12.');
  await both(page, '/lab/maxflow classic', findings);

  await page.getByTestId('mxf-example-1').click();
  await expect(page.getByTestId('mxf-answer')).toHaveText('Maximum flow from S to T = 2.');
  await page.getByRole('button', { name: 'Next step' }).click();
  await page.getByRole('button', { name: 'Next step' }).click();
  await expect(page.getByTestId('lab-note')).toHaveText('Path 2: S → C → D ⇠ A → E → F → T. Least room = min(1, 1, 1, 1, 1, 1) = 1. It takes 1 back from A → D. Total flow 2.');
  await both(page, '/lab/maxflow undo', findings);
  await page.getByRole('button', { name: 'Next step' }).click();
  await expect(page.getByTestId('lab-note')).toContainText('S can still reach only {S}.');

  // Mistakes keep the last answer.
  await page.getByTestId('mxf-sink').fill('Z');
  await expect(page.getByTestId('mxf-error')).toHaveText('The sink must be one of the nodes in the list. Showing the last answer that worked.');
  await expect(page.getByTestId('mxf-answer')).toHaveText('Maximum flow from S to T = 2.');
  await page.getByTestId('mxf-edges').fill('S A 4\nA Z 3');
  await expect(page.getByTestId('mxf-error')).toHaveCount(0);
  await expect(page.getByTestId('mxf-answer')).toHaveText('Maximum flow from S to Z = 3.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=maxflow&seed=7');
  const set = practiceSet(7, 5, ['maxflow']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Maximum flow');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
