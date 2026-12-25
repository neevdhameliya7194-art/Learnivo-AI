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

test('Equal-area lab: critical angle and time, swing curve, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('critical clearing');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 720');
  await page.getByTestId('lab-equal-area').click();
  await expect(page).toHaveURL(/\/lab\/equalarea$/);

  await expect(page.getByTestId('eq-answer')).toHaveText('Critical clearing angle 82.78°, critical clearing time 0.345 s. Cleared after 0.2 s the generator stays in step and swings out to 79.57°.');
  await expect(page.getByTestId('eq-areas')).toHaveText('Area gained in the fault: 0.1789. Area available to brake: 0.5453. The braking area is large enough.');
  await expect(page.getByTestId('eq-table')).toContainText('138.2°');
  await both(page, '/lab/equalarea one of two lines', findings);
  await page.getByTestId('eq-tc').fill('0.5');
  await expect(page.getByTestId('eq-answer')).toContainText('Cleared after 0.5 s the generator falls out of step.');
  await expect(page.getByTestId('eq-areas')).toContainText('The braking area is too small.');
  await page.getByTestId('eq-example-2').click();
  await expect(page.getByTestId('eq-answer')).toHaveText('There is no critical angle: the rotor turns back even while the fault lasts. Cleared after 0.5 s the generator stays in step and swings out to 53.27°.');
  await both(page, '/lab/equalarea light load', findings);
  await page.getByTestId('eq-example-3').click();
  await expect(page.getByTestId('eq-answer')).toContainText('No clearing time is short enough');
  await page.getByTestId('eq-example-1').click();
  await expect(page.getByTestId('eq-answer')).toHaveText('Critical clearing angle 81.72°, critical clearing time 0.243 s. Cleared after 0.3 s the generator falls out of step.');

  // Mistakes keep the last answer.
  await page.getByTestId('eq-p3').fill('0.9');
  await expect(page.getByTestId('eq-error')).toHaveText('After the fault the peak must be above the turbine power and not above the peak before the fault. Showing the last answer that worked.');
  await expect(page.getByTestId('eq-answer')).toContainText('81.72°');
  await page.getByTestId('eq-p3').fill('1.5');
  await expect(page.getByTestId('eq-error')).toHaveCount(0);
  await expect(page.getByTestId('eq-answer')).not.toContainText('81.72°');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=equalarea&seed=7');
  const set = practiceSet(7, 5, ['equalarea']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Equal-area criterion');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
