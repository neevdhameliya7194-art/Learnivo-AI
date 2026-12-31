import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The reciprocating air compressor lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Reciprocating air compressor lab: staged work, delivery temperature, efficiencies, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('reciprocating compressor');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 799');
  await page.getByTestId('lab-reciprocating').click();
  await expect(page).toHaveURL(/\/lab\/aircomp$/);

  await expect(page.getByTestId('ac-answer')).toHaveText('Needs 20.84 kW in 2 stages; air leaves each stage at 113.6 °C and the isothermal efficiency is 87.86%.');
  await expect(page.getByTestId('ac-line').nth(1)).toHaveText('Stage pressures: 100 → 300 → 900 kPa');
  await expect(page.getByTestId('ac-line').nth(6)).toHaveText('In one stage it would need 1431 kJ/min and deliver at 225.2 °C; staging saves 12.61%');
  await expect(page.getByTestId('ac-bar-staged')).toHaveText('2 stages: 1250 kJ/min');
  await expect(page.getByTestId('ac-bar-iso')).toHaveText('Isothermal (least possible): 1099 kJ/min');
  await both(page, '/lab/aircomp two-stage', findings);

  await page.getByTestId('ac-example-1').click();
  await expect(page.getByTestId('ac-answer')).toHaveText('Needs 7.93 kW in 1 stage; air leaves at 159.5 °C and the isothermal efficiency is 81.8%.');
  await expect(page.getByTestId('ac-bar-staged')).toHaveText('2 stages: 429.6 kJ/min');
  await page.getByTestId('ac-example-2').click();
  await expect(page.getByTestId('ac-answer')).toHaveText('Needs 8.341 kW in 3 stages; air leaves each stage at 153.9 °C and the isothermal efficiency is 83.1%.');
  await expect(page.getByTestId('ac-line').nth(1)).toHaveText('Stage pressures: 100 → 400 → 1600 → 6400 kPa');
  await page.getByTestId('ac-stages-4').click();
  await expect(page.getByTestId('ac-line').nth(1)).toHaveText('Stage pressures: 100 → 282.8 → 800 → 2263 → 6400 kPa');
  await both(page, '/lab/aircomp four stages', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ac-p2').fill('80');
  await expect(page.getByTestId('ac-error')).toContainText('The delivery pressure must be higher than the suction pressure. Showing the last answer that worked.');
  await expect(page.getByTestId('ac-answer')).toContainText('in 4 stages');
  await page.getByTestId('ac-p2').fill('3000');
  await page.getByTestId('ac-stages-1').click();
  await page.getByTestId('ac-cl').fill('20');
  await expect(page.getByTestId('ac-error')).toContainText('With 20% clearance the first stage would re-expand almost all its air');
  await page.getByTestId('ac-cl').fill('3');
  await expect(page.getByTestId('ac-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=aircomp&seed=7');
  const set = practiceSet(7, 5, ['aircomp']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Reciprocating air compressor');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
