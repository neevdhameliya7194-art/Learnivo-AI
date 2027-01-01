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

test('Wind turbine lab: Betz limit, slowing factor, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('betz');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 823');
  await page.getByTestId('lab-wind').click();
  await expect(page).toHaveURL(/\/lab\/windturb$/);

  await expect(page.getByTestId('wt-answer')).toHaveText('The rotor takes 2.851 MW out of the 4.811 MW in the wind: Cp = 0.5926, which is 100% of the Betz limit.');
  await expect(page.getByTestId('wt-thrust')).toHaveText('3. The wind pushes the rotor back with ½ρAv² × 4a(1 − a) = 427.6 kN.');
  await expect(page.getByTestId('wt-tip')).toHaveText('4. The blade tips move at π × 100 × 15 ÷ 60 = 78.54 m/s, a tip-speed ratio of 7.854.');
  await expect(page.getByTestId('wt-warn')).toHaveCount(0);
  await both(page, '/lab/windturb betz', findings);
  await page.getByTestId('wt-example-2').click();
  await expect(page.getByTestId('wt-answer')).toContainText('87.61% of the Betz limit');
  await expect(page.getByTestId('wt-warn')).toContainText('only rough here');
  await both(page, '/lab/windturb slowed too much', findings);
  await page.getByTestId('wt-example-3').click();
  await expect(page.getByTestId('wt-answer')).toContainText('takes 325.7 W out of the 636.2 W');
  await both(page, '/lab/windturb rooftop', findings);
  // Mistakes keep the last answer.
  await page.getByTestId('wt-a').fill('0.7');
  await expect(page.getByTestId('wt-error')).toHaveText('The slowing factor a is from 0 to 0.5, and may be a fraction such as 1/3. Showing the last answer that worked.');
  await expect(page.getByTestId('wt-answer')).toContainText('325.7 W');
  await page.getByTestId('wt-a').fill('0.5');
  await expect(page.getByTestId('wt-error')).toHaveCount(0);
  await expect(page.getByTestId('wt-cp')).toContainText('= 0.5, so the power is 318.1 W.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=windturb&seed=7');
  const set = practiceSet(7, 5, ['windturb']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Wind turbines and the Betz limit');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
