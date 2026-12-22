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

test('Dual-slope ADC lab: count, hum, saturation, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('dual-slope');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 556');
  await page.getByTestId('lab-dual-slope').click();
  await expect(page).toHaveURL(/\/lab\/dualslope$/);

  await expect(page.getByTestId('ds-answer')).toHaveText('The counter stops at 1200 and shows 1.2 V. One conversion takes 44 ms.');
  await expect(page.getByTestId('ds-line').nth(5)).toHaveText('The first slope holds exactly 1 period of the 50 Hz hum, so it averages to zero.');
  await both(page, '/lab/dualslope multimeter', findings);
  await page.screenshot({ path: 'test-results/shot-dualslope.png', fullPage: true });

  // Another RC changes the picture but not the count.
  await page.getByTestId('ds-rc').fill('40');
  await expect(page.getByTestId('ds-answer')).toHaveText('The counter stops at 1200 and shows 1.2 V. One conversion takes 44 ms.');
  await expect(page.getByTestId('ds-line').nth(0)).toContainText('= 0.6 V.');
  await page.getByTestId('ds-example-1').click();
  await expect(page.getByTestId('ds-line').nth(5)).toContainText('235.3 mV, or 235.3 counts.');
  await page.getByTestId('ds-example-2').click();
  await expect(page.getByTestId('ds-answer')).toHaveText('The counter stops at 347 and shows 0.347 V. One conversion takes 26.95 ms.');
  await page.getByTestId('ds-example-3').click();
  await expect(page.getByTestId('ds-answer')).toHaveText('The integrator would need 18 V and saturates at 12 V. Make RC larger.');
  await both(page, '/lab/dualslope saturated', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ds-vin').fill('2.5');
  await expect(page.getByTestId('ds-error')).toHaveText('The input must be 0 to 2 V, twice the reference. Above that the counter overflows. Showing the last answer that worked.');
  await expect(page.getByTestId('ds-answer')).toContainText('18 V');
  await page.getByTestId('ds-vin').fill('0.5');
  await expect(page.getByTestId('ds-error')).toHaveCount(0);
  await expect(page.getByTestId('ds-answer')).toHaveText('The counter stops at 500 and shows 0.5 V. One conversion takes 30 ms.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=dualslope&seed=7');
  const set = practiceSet(7, 5, ['dualslope']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Dual-slope ADC');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
