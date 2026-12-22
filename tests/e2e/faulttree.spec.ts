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

test('Fault tree lab: cut sets, chances, shared causes, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('fault tree');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 555');
  await page.getByTestId('lab-fault').click();
  await expect(page).toHaveURL(/\/lab\/faulttree$/);

  await expect(page.getByTestId('ft-answer')).toHaveText('The chance of Down is 0.002897. It has 3 minimal cut sets. Single point of failure: Bug.');
  await expect(page.getByTestId('lab-note')).toHaveText('Cut set {Bug}: if this one happens, Down happens. Chance: 0.001.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Cut set {Mains, UPS}: if all of these happen, Down happens. Chance: 0.02 × 0.05 = 0.001.');
  await expect(page.getByTestId('ft-line').nth(1)).toContainText('= 0.0029.');
  await both(page, '/lab/faulttree website', findings);

  await page.getByTestId('ft-example-1').click();
  await expect(page.getByTestId('ft-answer')).toHaveText('The chance of Fail is 0.01247. It has 2 minimal cut sets. Single point of failure: Cooling.');
  await both(page, '/lab/faulttree shared cause', findings);
  await page.getByTestId('ft-example-2').click();
  await expect(page.getByTestId('ft-answer')).toContainText('It has 4 minimal cut sets.');

  // Mistakes keep the last answer.
  await page.getByTestId('ft-gates').fill('Trip = S1 & S2 | S3');
  await expect(page.getByTestId('ft-error')).toHaveText('Trip mixes & and |. Give each gate its own line. Showing the last answer that worked.');
  await expect(page.getByTestId('ft-answer')).toContainText('It has 4 minimal cut sets.');
  await page.getByTestId('ft-gates').fill('Trip = S1 & S2 & S3 & Logic');
  await expect(page.getByTestId('ft-error')).toHaveCount(0);
  await expect(page.getByTestId('ft-answer')).toHaveText('The chance of Trip is 3.2 × 10⁻⁸. It has 1 minimal cut set. No single event can cause it alone.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=faulttree&seed=7');
  const set = practiceSet(7, 5, ['faulttree']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Fault tree analysis');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
