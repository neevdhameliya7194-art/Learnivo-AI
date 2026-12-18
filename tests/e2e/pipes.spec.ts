import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The pipes lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Pipes lab: series losses, parallel split, equivalent pipe, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('dupuit');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 383');
  await page.getByTestId('lab-pipes').click();
  await expect(page).toHaveURL(/\/lab\/pipes$/);

  // Series: 12.24 + 61.97 + 130.6 m with f = 0.02 and Q = 0.1 m³/s.
  await expect(page.getByTestId('pipe-answer')).toHaveText('Head loss 204.8 m for Q = 0.1 m³/s through all 3 pipes; pipe 3 loses the most (63.76 %). Equivalent pipe: 0.1962 m across, 3600 m long.');
  await expect(page.getByTestId('pipe-step-2')).toHaveText('2. Add the losses: h = 12.24 + 61.97 + 130.6 = 204.8 m, a pressure drop of 2009 kPa for water.');
  await expect(page.getByTestId('pipe-step-3')).toHaveText('3. Equivalent pipe (Dupuit): f1·ΣL/d⁵ = Σ fi·Li/di⁵ gives d = 0.1962 m for L = 3600 m.');
  await expect(page.getByTestId('pipe-table')).toContainText('5.659');
  await both(page, '/lab/pipes series', findings);

  // The same three pipes side by side.
  await page.getByTestId('pipe-mode-parallel').click();
  await expect(page.getByTestId('pipe-answer')).toHaveText('Head loss 3.994 m across every pipe; the flow splits 0.05712 + 0.02539 + 0.01749 m³/s. Equivalent pipe: 0.3753 m across, 1800 m long.');
  await expect(page.getByTestId('pipe-step-1')).toHaveText('1. Every pipe joins A to B, so each has the same head loss, and Q is shared in proportion to √(d⁵/(f·L)): 0.5712 : 0.2539 : 0.1749.');
  await page.getByTestId('pipe-example-2').click();
  await expect(page.getByTestId('pipe-answer')).toHaveText('Head loss 11.01 m across every pipe; the flow splits 0.292 + 0.1039 + 0.1041 m³/s. Equivalent pipe: 0.496 m across, 800 m long.');
  await both(page, '/lab/pipes parallel', findings);
  await page.getByTestId('pipe-example-3').click();
  await expect(page.getByTestId('pipe-answer')).toHaveText('Head loss 28.02 m for Q = 0.05 m³/s through both pipes; pipe 2 loses the most (93.21 %). Equivalent pipe: 0.1642 m across, 900 m long.');

  // Mistakes keep the last answer.
  await page.getByTestId('pipe-f').fill('0.02, 0.02, 0.02');
  await expect(page.getByTestId('pipe-error')).toHaveText('Give one friction factor for all the pipes, or one for each of the 2 pipes. Showing the last answer that worked.');
  await expect(page.getByTestId('pipe-answer')).toContainText('Head loss 28.02 m');
  await page.getByTestId('pipe-f').fill('0.5');
  await expect(page.getByTestId('pipe-error')).toContainText('Friction factors must be between 0.005 and 0.1.');
  await page.getByTestId('pipe-f').fill('0.02');
  await page.getByTestId('pipe-q').fill('0');
  await expect(page.getByTestId('pipe-error')).toContainText('The flow Q must be above 0');
  await page.getByTestId('pipe-q').fill('0.3');
  await page.getByTestId('pipe-l').fill('1000, 1000');
  await page.getByTestId('pipe-d').fill('0.3, 0.2');
  await page.getByTestId('pipe-mode-parallel').click();
  await expect(page.getByTestId('pipe-error')).toHaveCount(0);
  await expect(page.getByTestId('pipe-answer')).toHaveText('Head loss 32.95 m across every pipe; the flow splits 0.2201 + 0.07988 m³/s. Equivalent pipe: 0.3396 m across, 1000 m long.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=pipes&seed=7');
  const set = practiceSet(7, 5, ['pipes']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Pipes in series and parallel');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
