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

test('Solar panel lab: curve, best point, sun and heat, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('photovoltaic');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 652');
  await page.getByTestId('lab-solar').click();
  await expect(page).toHaveURL(/\/lab\/solarcell$/);

  await expect(page.getByTestId('sc-answer')).toHaveText('The panel can give 277.6 W at 32.59 V. The load of 10 Ω takes 137 W, which is 49.4 % of it.');
  await expect(page.getByTestId('sc-working')).toContainText('Fill factor = 277.6 / (38 × 9) = 0.8116');
  await expect(page.getByTestId('sc-duty')).toContainText('D = 0.618');
  await both(page, '/lab/solarcell test conditions', findings);

  await page.getByTestId('sc-example-1').click();
  await expect(page.getByTestId('sc-answer')).toContainText('The panel can give 237.9 W at 27.86 V.');
  await page.getByTestId('sc-example-3').click();
  await expect(page.getByTestId('sc-answer')).toContainText('which is 100 % of it');
  await page.getByTestId('sc-example-2').click();
  await expect(page.getByTestId('sc-answer')).toContainText('The panel can give 63.94 W at 30.16 V.');
  await both(page, '/lab/solarcell cloudy', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('sc-cells').fill('10');
  await expect(page.getByTestId('sc-error')).toHaveText('That is 3.8 V for each cell. A cell has 0.3 to 1.5 V; check the voltage and the number of cells. Showing the last answer that worked.');
  await expect(page.getByTestId('sc-answer')).toContainText('63.94 W');
  await page.getByTestId('sc-cells').fill('72');
  await expect(page.getByTestId('sc-error')).toHaveCount(0);
  await expect(page.getByTestId('sc-answer')).not.toContainText('63.94 W');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=solarcell&seed=7');
  const set = practiceSet(7, 5, ['solarcell']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Solar panel');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
