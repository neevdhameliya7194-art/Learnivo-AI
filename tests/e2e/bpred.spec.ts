import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The branch prediction lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Branch prediction lab: 2-bit and 1-bit predictors, comparison, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('saturating');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 423');
  await page.getByTestId('lab-branch').click();
  await expect(page).toHaveURL(/\/lab\/bpred$/);

  await expect(page.getByTestId('bp-answer')).toHaveText('2-bit counter: 7 of 12 predicted correctly (58.33 %), 5 mispredictions costing 10 stall cycles.');
  await expect(page.getByTestId('lab-note')).toHaveText('1. Predict not taken, actually taken: mispredicted. The counter goes 00 → 01 (weakly not taken).');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('2. Predict not taken, actually taken: mispredicted. The counter goes 01 → 10 (weakly taken).');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('4. Predict taken, actually not taken: mispredicted. The counter goes 11 → 10 (weakly taken).');
  await expect(page.getByTestId('bp-compare')).toContainText('1-bit predictor');
  await expect(page.getByTestId('bp-compare')).toContainText('58.33');
  await expect(page.getByTestId('bp-table')).toContainText('WRONG');
  await both(page, '/lab/bpred 2-bit loop', findings);

  await page.getByTestId('bp-example-1').click();
  await expect(page.getByTestId('bp-answer')).toHaveText('1-bit predictor: 6 of 12 predicted correctly (50 %), 6 mispredictions costing 12 stall cycles.');
  await expect(page.getByTestId('lab-note')).toHaveText('1. Predict not taken, actually taken: mispredicted. The bit flips to T.');
  await page.getByTestId('bp-start-1').click();
  await expect(page.getByTestId('bp-answer')).toHaveText('1-bit predictor: 7 of 12 predicted correctly (58.33 %), 5 mispredictions costing 10 stall cycles.');
  await both(page, '/lab/bpred 1-bit', findings);

  await page.getByTestId('bp-example-3').click();
  await expect(page.getByTestId('bp-answer')).toHaveText('2-bit counter: 0 of 10 predicted correctly (0 %), 10 mispredictions costing 30 stall cycles.');
  await page.getByTestId('bp-example-2').click();
  await expect(page.getByTestId('bp-answer')).toHaveText('2-bit counter: 7 of 8 predicted correctly (87.5 %), 1 misprediction costing 3 stall cycles.');

  // Mistakes keep the last answer.
  await page.getByTestId('bp-outcomes').fill('TTQ');
  await expect(page.getByTestId('bp-error')).toContainText('"TTQ" is not a list of outcomes.');
  await expect(page.getByTestId('bp-answer')).toContainText('7 of 8 predicted correctly');
  await page.getByTestId('bp-kind-1bit').click();
  await page.getByTestId('bp-outcomes').fill('TN');
  await page.getByTestId('bp-penalty').fill('4');
  await expect(page.getByTestId('bp-error')).toHaveCount(0);
  await expect(page.getByTestId('bp-answer')).toHaveText('1-bit predictor: 0 of 2 predicted correctly (0 %), 2 mispredictions costing 8 stall cycles.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=bpred&seed=7');
  const set = practiceSet(7, 5, ['bpred']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Branch prediction');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
