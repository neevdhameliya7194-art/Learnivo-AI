import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Steam calorimeter lab: throttling, separator, too wet, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('throttling');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 814');
  await page.getByTestId('lab-steam').click();
  await expect(page).toHaveURL(/\/lab\/steamcal$/);

  await expect(page.getByTestId('sd-answer')).toHaveText('The steam in the pipe is 96.6% dry. x = 0.966.');
  await expect(page.getByTestId('sd-h2')).toHaveText('1. Superheat after the valve: 115 − 99.6 = 15.4 °C. So h = 2675 + 2.1 × 15.4 = 2708 kJ/kg.');
  await expect(page.getByTestId('sd-x')).toHaveCount(0);
  await both(page, '/lab/steamcal throttling', findings);
  await page.getByTestId('sd-example-1').click();
  await expect(page.getByTestId('sd-answer')).toHaveText('The steam in the pipe is 87.34% dry: 96.08% at the valve, less the water caught by the separator. x = 0.8734.');
  await expect(page.getByTestId('sd-x')).toContainText('is dry steam. In the pipe x = 0.8734.');
  await both(page, '/lab/steamcal separator', findings);
  await page.getByTestId('sd-example-2').click();
  await expect(page.getByTestId('sd-answer')).toContainText('at most 0.9499');
  await expect(page.getByTestId('sd-wet')).toContainText('the enthalpy after the valve is not known');
  await both(page, '/lab/steamcal too wet', findings);
  // Mistakes keep the last answer.
  await page.getByTestId('sd-t2').fill('90');
  await expect(page.getByTestId('sd-error')).toHaveText('The thermometer cannot read less than the boiling point while there is steam. Showing the last answer that worked.');
  await expect(page.getByTestId('sd-answer')).toContainText('at most 0.9499');
  await page.getByTestId('sd-t2').fill('110');
  await expect(page.getByTestId('sd-error')).toHaveCount(0);
  await expect(page.getByTestId('sd-answer')).toHaveText('The steam in the pipe is 96.08% dry. x = 0.9608.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=steamcal&seed=7');
  const set = practiceSet(7, 5, ['steamcal']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Steam dryness by calorimeter');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
