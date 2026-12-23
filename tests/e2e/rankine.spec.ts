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

test('Rankine cycle lab: steam-table values, losses, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('rankine dryness');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 643');
  await page.getByTestId('lab-rankine').click();
  await expect(page).toHaveURL(/\/lab\/rankine$/);

  await expect(page.getByTestId('rk-answer')).toHaveText('The cycle turns 26.02% of the heat into work: 710 kJ for each kg of steam. The steam leaves the turbine with dryness x2 = 0.8861.');
  await expect(page.getByTestId('rk-line').first()).toHaveText('Turbine, no losses: the entropy stays the same. x2 = (s1 − sf) ÷ sfg = (6.745 − 1.2132) ÷ 6.2426 = 0.8861.');
  await both(page, '/lab/rankine ideal', findings);

  await page.getByTestId('rk-example-4').click();
  await expect(page.getByTestId('rk-answer')).toContainText('dryness x2 = ');
  await expect(page.getByTestId('rk-note').nth(2)).toHaveText('Without losses the efficiency would be 43.03%.');
  await both(page, '/lab/rankine losses', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('rk-example-0').click();
  await page.getByTestId('rk-p2').fill('10');
  await expect(page.getByTestId('rk-error')).toHaveText('hfg ÷ sfg must be the boiling temperature at 10 kPa, about 319 K, but it is 365 K. Check the condenser row of the table. Showing the last answer that worked.');
  await expect(page.getByTestId('rk-answer')).toContainText('26.02%');
  await page.getByTestId('rk-p2').fill('75');
  await expect(page.getByTestId('rk-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=rankine&seed=7');
  const set = practiceSet(7, 5, ['rankine']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Rankine cycle');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
