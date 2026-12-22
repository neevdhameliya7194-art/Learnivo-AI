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

test('Crashing a project lab: cost slopes, day by day, a day given back, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('crashing slopes');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 555');
  await page.getByTestId('lab-crashing').click();
  await expect(page).toHaveURL(/\/lab\/crashing$/);

  await expect(page.getByTestId('cr-answer')).toHaveText('The cheapest plan takes 11 days and costs 3040. The shortest takes 9 days and costs 3190.');
  await expect(page.getByTestId('cr-line').nth(0)).toHaveText('Cost of one day saved = (crash cost − normal cost) ÷ (normal days − crash days): A 60, B 80, C 120, D 150.');
  await both(page, '/lab/crashing normal', findings);
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Cut B by 1 day: 80 more direct cost, 100 less indirect cost. Now 11 days, total 3040. This is the lowest total.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toContainText('Cut B and C by 1 day');
  await both(page, '/lab/crashing shortest', findings);
  await page.screenshot({ path: 'test-results/shot-crashing.png', fullPage: true });

  await page.getByTestId('cr-example-2').click();
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toContainText('Cut A and D by 1 day and give M 1 day back');
  await page.getByTestId('cr-example-3').click();
  await expect(page.getByTestId('cr-line').nth(2)).toContainText('so crashing does not pay');

  // Mistakes keep the last answer.
  await page.getByTestId('cr-text').fill('A - 5 3 100 500\nB C 4 3 200 320');
  await expect(page.getByTestId('cr-error')).toHaveText('C comes before B, so its own line must be above. Showing the last answer that worked.');
  await expect(page.getByTestId('cr-answer')).toContainText('costs 750');
  await page.getByTestId('cr-text').fill('A - 5 3 100 500\nB A 4 3 200 320');
  await page.getByTestId('cr-perday').fill('500');
  await expect(page.getByTestId('cr-error')).toHaveCount(0);
  await expect(page.getByTestId('cr-answer')).toHaveText('The cheapest plan takes 6 days and costs 3820. It is also the shortest.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=crashing&seed=7');
  const set = practiceSet(7, 5, ['crashing']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Crashing a project');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
