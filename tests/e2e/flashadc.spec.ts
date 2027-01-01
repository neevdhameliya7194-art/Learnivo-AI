import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The flash ADC lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Flash ADC lab: thermometer code, bubbles, both encoders, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('thermometer');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 828');
  await page.getByTestId('lab-flash').click();
  await expect(page).toHaveURL(/\/lab\/flashadc$/);

  await expect(page.getByTestId('fa-answer')).toHaveText('5.3 V becomes 101 (5): 5 of the 7 comparators should read 1, and one step is 1 V.');
  await expect(page.getByTestId('fa-range')).toHaveText('Code 101 stands for every input from 5 V to 6 V. Read as the middle, 5.5 V, the quantisation error is −0.2 V (at most ±0.5 V).');
  await expect(page.getByTestId('fa-thermo')).toHaveText('Thermometer code, highest first: 0011111. Priority encoder (highest 1): 5. Counting the 1s: 5.');
  await expect(page.getByTestId('fa-table')).toContainText('255');
  await both(page, '/lab/flashadc 3 bits', findings);

  await page.getByTestId('fa-example-1').click();
  await expect(page.getByTestId('fa-answer')).toHaveText('5.3 V becomes 101 (5): 5 of the 7 comparators should read 1, and one step is 1 V. The thermometer code is really 0011011, with a 0 below a 1 (a bubble): a priority encoder gives 101 (5) and counting the 1s gives 100 (4).');
  await both(page, '/lab/flashadc bubble', findings);

  // A false 1 at the top: the priority encoder is 5 steps out, the ones counter 1.
  await page.getByTestId('fa-example-2').click();
  await expect(page.getByTestId('fa-thermo')).toHaveText('Thermometer code, highest first: 1000011. Priority encoder (highest 1): 7. Counting the 1s: 3.');

  await page.getByTestId('fa-example-3').click();
  await expect(page.getByTestId('fa-answer')).toHaveText('3.2 V becomes 1010 (10): 10 of the 15 comparators should read 1, and one step is 0.3125 V.');
  await both(page, '/lab/flashadc 4 bits', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('fa-vin').fill('6');
  await expect(page.getByTestId('fa-error')).toHaveText('The input voltage is a number from 0 to the reference voltage (5 V). Showing the last answer that worked.');
  await expect(page.getByTestId('fa-answer')).toContainText('3.2 V becomes 1010');
  await page.getByTestId('fa-vin').fill('5');
  await expect(page.getByTestId('fa-error')).toHaveCount(0);
  await expect(page.getByTestId('fa-answer')).toContainText('5 V becomes 1111 (15)');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=flashadc&seed=7');
  const set = practiceSet(7, 5, ['flashadc']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Flash ADC');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
