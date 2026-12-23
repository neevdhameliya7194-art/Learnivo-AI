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

test('Pelton wheel lab: sizes, power, best speed, jet ratio, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('hydroelectric');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 636');
  await page.getByTestId('lab-pelton').click();
  await expect(page).toHaveURL(/\/lab\/pelton$/);

  await expect(page.getByTestId('pw-answer')).toHaveText('1667 kW at the shaft, 85.0% overall. The wheel measures 1.297 m across, with one jet of 85.63 mm and about 23 buckets.');
  await expect(page.getByTestId('pw-hydraulic')).toHaveText('Hydraulic efficiency 93.1%. With these buckets the most is 93.5%, when they run at half the speed of the jet; now it is 0.4694 of it.');
  await expect(page.getByTestId('pw-working').nth(1)).toHaveText('D = 60u ÷ (πN) = 60 × 40.75 ÷ (π × 600) = 1.297 m.');
  await expect(page.getByTestId('pw-warning')).toHaveCount(0);
  await both(page, '/lab/pelton one jet', findings);

  await page.getByTestId('pw-example-1').click();
  await expect(page.getByTestId('pw-answer')).toContainText('3334 kW at the shaft, 85.0% overall.');
  await expect(page.getByTestId('pw-answer')).toContainText('with 2 jets of 85.63 mm');
  await page.getByTestId('pw-example-2').click();
  await expect(page.getByTestId('pw-warning')).toContainText('The jet ratio D/d is only 6.184.');
  await both(page, '/lab/pelton too much water', findings);
  await page.getByTestId('pw-example-3').click();
  await expect(page.getByTestId('pw-answer')).toContainText('30000 kW at the shaft');
  await expect(page.getByTestId('pw-warning')).toHaveCount(0);
  await page.getByTestId('pw-example-4').click();
  await expect(page.getByTestId('pw-answer')).toContainText('1272 kW at the shaft, 64.8% overall.');
  await both(page, '/lab/pelton slow', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('pw-ku').fill('0.99');
  await expect(page.getByTestId('pw-error')).toHaveText('The speed ratio Ku must be from 0.1 to less than Cv = 0.98, or the buckets run away from the jet. Showing the last answer that worked.');
  await expect(page.getByTestId('pw-answer')).toContainText('1272 kW');
  await page.getByTestId('pw-ku').fill('0.46');
  await expect(page.getByTestId('pw-error')).toHaveCount(0);
  await expect(page.getByTestId('pw-answer')).toContainText('1667 kW');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=pelton&seed=7');
  const set = practiceSet(7, 5, ['pelton']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Pelton wheel');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
