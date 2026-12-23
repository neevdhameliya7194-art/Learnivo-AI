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

test('Universal joint lab: speeds, angles, torque, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('universal joint');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 575');
  await page.getByTestId('lab-universal').click();
  await expect(page).toHaveURL(/\/lab\/hookejoint$/);

  await expect(page.getByTestId('hj-answer')).toHaveText('The driven shaft swings between 469.8 and 532.1 rev/min, twice in every turn.');
  await expect(page.getByTestId('hj-line').nth(1)).toContainText('= 1.03, so the driven shaft turns at 515 rev/min.');
  await expect(page.getByTestId('hj-line').nth(6)).toContainText('this takes a torque of 171.3 N·m');
  await both(page, '/lab/hookejoint car shaft', findings);

  await page.getByTestId('hj-example-1').click();
  await expect(page.getByTestId('hj-answer')).toHaveText('The driven shaft swings between 383 and 652.7 rev/min, twice in every turn.');
  await both(page, '/lab/hookejoint steep', findings);
  await page.getByTestId('hj-theta').fill('90');
  await expect(page.getByTestId('hj-line').nth(2)).toContainText('Both shafts are level.');
  await page.getByTestId('hj-example-3').click();
  await expect(page.getByTestId('hj-answer')).toHaveText('The shafts are in line, so both turn at 500 rev/min all the time.');

  // Mistakes keep the last answer.
  await page.getByTestId('hj-alpha').fill('60');
  await expect(page.getByTestId('hj-error')).toHaveText('The angle between the shafts must be 0 to 45°. Showing the last answer that worked.');
  await expect(page.getByTestId('hj-answer')).toContainText('in line');
  await page.getByTestId('hj-alpha').fill('5');
  await expect(page.getByTestId('hj-error')).toHaveCount(0);
  await expect(page.getByTestId('hj-answer')).toHaveText('The driven shaft swings between 498.1 and 501.9 rev/min, twice in every turn.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=hookejoint&seed=7');
  const set = practiceSet(7, 5, ['hookejoint']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Universal joint');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
