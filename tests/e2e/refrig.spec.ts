import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The refrigerators and heat pumps lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Refrigerators and heat pumps lab: power, heat rejected, Carnot limit, heat pump, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('refrigerator');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 143');
  await page.getByTestId('lab-refrigerators').click();
  await expect(page).toHaveURL(/\/lab\/refrig$/);

  await expect(page.getByTestId('rf-answer')).toHaveText('Needs 1.667 kW of power and rejects 6.667 kW; COP 3 is 33.56% of the Carnot limit 8.938.');
  await expect(page.getByTestId('rf-line').nth(1)).toHaveText('Carnot limit as a refrigerator: COP = T_L ÷ (T_H − T_L) = 268.15 ÷ 30 = 8.938');
  await expect(page.getByTestId('rf-line').nth(6)).toHaveText('Cooling load in tonnes of refrigeration = 5 ÷ 3.517 = 1.422 TR');
  await expect(page.getByTestId('rf-hp')).toHaveText('As a heat pump the same machine delivers 6.667 kW of heat for 1.667 kW of work: COP 4, against a Carnot limit of 9.938.');
  await expect(page.getByTestId('rf-bar-carnot')).toHaveText('Carnot COP: 8.938');
  await both(page, '/lab/refrig cold store', findings);

  await page.getByTestId('rf-example-1').click();
  await expect(page.getByTestId('rf-answer')).toHaveText('Needs 0.15 kW of power and rejects 0.45 kW; COP 2 is 37.62% of the Carnot limit 5.316.');
  await expect(page.getByTestId('rf-line').nth(0)).toHaveText('Absolute temperatures: T_L = −18 + 273.15 = 255.15 K, T_H = 30 + 273.15 = 303.15 K');
  await page.getByTestId('rf-example-2').click();
  await expect(page.getByTestId('rf-answer')).toHaveText('Needs 1.556 kW of power and rejects 8.556 kW; COP 4.5 is 30.7% of the Carnot limit 14.66.');
  await both(page, '/lab/refrig air conditioner', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('rf-cop').fill('20');
  await expect(page.getByTestId('rf-error')).toContainText('A COP of 20 beats the Carnot limit of 14.66 between these temperatures, which no machine can do.');
  await expect(page.getByTestId('rf-answer')).toContainText('COP 4.5 is 30.7%');
  await page.getByTestId('rf-th').fill('10');
  await expect(page.getByTestId('rf-error')).toContainText('The surroundings must be warmer than the cold space.');
  await page.getByTestId('rf-th').fill('40');
  await page.getByTestId('rf-cop').fill('4.5');
  await expect(page.getByTestId('rf-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=refrig&seed=7');
  const set = practiceSet(7, 5, ['refrig']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Refrigerator and heat pump COP');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
