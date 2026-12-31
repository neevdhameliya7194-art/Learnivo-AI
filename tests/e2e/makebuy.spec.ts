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

test('Make or buy lab: expected costs, risk, budget, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('contract, each');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 813');
  await page.getByTestId('lab-make').click();
  await expect(page).toHaveURL(/\/lab\/makebuy$/);

  await expect(page.getByTestId('mb-answer')).toHaveText('Buy has the lowest expected cost, 270. Next is Reuse at 333.');
  await expect(page.getByTestId('mb-row-1')).toHaveText('Reuse: 0.5 × 250 + 0.5 × 416 = 333');
  await expect(page.getByTestId('mb-risk')).toHaveText('Buy also has the lowest worst case, 420, and no option has a better chance of staying within 400.');
  await both(page, '/lab/makebuy four ways', findings);
  await page.getByTestId('mb-example-1').click();
  await expect(page.getByTestId('mb-answer')).toHaveText('Buy has the lowest expected cost, 200. Next is Build at 220.');
  await expect(page.getByTestId('mb-risk')).toHaveText('Build has the lowest worst case, 240, against 600 for Buy. The best chance of staying within 250 is 100%, with Build.');
  await both(page, '/lab/makebuy risky', findings);
  await page.getByTestId('mb-example-2').click();
  await expect(page.getByTestId('mb-answer')).toHaveText('Open source has the lowest expected cost, 118. Next is Buy at 210.');
  await both(page, '/lab/makebuy clear winner', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('mb-options').fill('Build: 0.5 100, 0.4 200\nBuy: 1 120');
  await expect(page.getByTestId('mb-error')).toHaveText('Build: the chances add up to 0.9, not 1. Showing the last answer that worked.');
  await expect(page.getByTestId('mb-answer')).toContainText('Open source');
  await page.getByTestId('mb-options').fill('Build: 0.5 100, 0.5 200\nBuy: 1 120');
  await expect(page.getByTestId('mb-error')).toHaveCount(0);
  await expect(page.getByTestId('mb-answer')).toHaveText('Buy has the lowest expected cost, 120. Next is Build at 150.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=makebuy&seed=7');
  const set = practiceSet(7, 5, ['makebuy']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Make-or-buy decision tree');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
