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

test('Sigma-delta lab: integrator, bit stream, average, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('oversampling');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 668');
  await page.getByTestId('lab-sigma-delta').click();
  await expect(page).toHaveURL(/\/lab\/sigmadelta$/);

  await expect(page.getByTestId('sd-answer')).toHaveText('10 of 16 bits are 1, so the reading is 0.25 V for an input of 0.3 V: an error of 0.05 V.');
  await expect(page.getByTestId('sd-bits')).toHaveText('1010110110110110');
  await expect(page.getByTestId('sd-reading')).toHaveText('Reading = Vref · (2 · ones ÷ N − 1) = 1 · (2 · 10 ÷ 16 − 1) = 0.25 V.');
  await expect(page.getByTestId('lab-note')).toContainText('Clock 1: the integrator is at 0 V, not below 0, so the bit is 1');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Clock 2: the integrator is at −0.7 V, below 0, so the bit is 0 and Vref is added: −0.7 + 0.3 + 1 = 0.6 V. Average so far: 0 V.');
  await both(page, '/lab/sigmadelta 16 clocks', findings);

  await page.getByTestId('sd-example-1').click();
  await expect(page.getByTestId('sd-answer')).toContainText('41 of 64 bits are 1, so the reading is 0.2813 V');
  await both(page, '/lab/sigmadelta 64 clocks', findings);
  await page.getByTestId('sd-example-2').click();
  await expect(page.getByTestId('sd-bits')).toHaveText('1010101010101010');
  await expect(page.getByTestId('sd-answer')).toContainText('no error');
  await page.getByTestId('sd-example-3').click();
  await expect(page.getByTestId('sd-answer')).toHaveText('5 of 32 bits are 1, so the reading is −1.719 V for an input of −1.7 V: an error of 0.01875 V.');
  await both(page, '/lab/sigmadelta negative', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('sd-vin').fill('3');
  await expect(page.getByTestId('sd-error')).toHaveText('The input must be from −2.5 to 2.5 V, with at most 3 decimals. Showing the last answer that worked.');
  await expect(page.getByTestId('sd-answer')).toContainText('−1.719 V');
  await page.getByTestId('sd-vin').fill('2.5');
  await expect(page.getByTestId('sd-error')).toHaveCount(0);
  await expect(page.getByTestId('sd-answer')).toContainText('32 of 32 bits are 1, so the reading is 2.5 V');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=sigmadelta&seed=7');
  const set = practiceSet(7, 5, ['sigmadelta']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Sigma-delta ADC');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
