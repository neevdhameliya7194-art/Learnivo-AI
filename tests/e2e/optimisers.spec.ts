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

test('Optimisers lab: four paths, divergence, first steps, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('rmsprop');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 546');
  await page.getByTestId('lab-optimisers').click();
  await expect(page).toHaveURL(/\/lab\/optimisers$/);

  await expect(page.getByTestId('op-answer')).toHaveText('After 60 steps from f = 33: Gradient descent 0.2069, Momentum 0.06692, RMSProp 2.126, Adam 2.76. Momentum is lowest here.');
  await expect(page.getByTestId('op-limit')).toHaveText('The valley is 50 times steeper one way than the other. Plain gradient descent settles only when η is below 2/50 = 0.04.');
  await both(page, '/lab/optimisers valley', findings);
  await page.getByTestId('op-show-adam').click();
  await expect(page.getByTestId('op-rule')).toContainText('w ← w − η·m̂/√ŝ');
  await expect(page.getByTestId('op-table')).toContainText('−3.97');

  await page.getByTestId('op-example-1').click();
  await expect(page.getByTestId('op-answer')).toHaveText('After 40 steps from f = 48: Gradient descent blows up, Momentum 0.4441, RMSProp 0.01088, Adam 0.3125. RMSProp is lowest here.');
  await page.getByTestId('op-show-sgd').click();
  await both(page, '/lab/optimisers diverging', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('op-beta').fill('1');
  await expect(page.getByTestId('op-error')).toHaveText('β must be at least 0 and less than 1. The usual value is 0.9. Showing the last answer that worked.');
  await expect(page.getByTestId('op-answer')).toContainText('Gradient descent blows up');
  await page.getByTestId('op-beta').fill('0.5');
  await expect(page.getByTestId('op-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=optimisers&seed=7');
  const set = practiceSet(7, 5, ['optimisers']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Optimisers');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
