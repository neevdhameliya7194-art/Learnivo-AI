import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('PWM timer lab: servo, motor and LED settings, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('pwm');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 828');
  await page.getByTestId('lab-pwm').click();
  await expect(page).toHaveURL(/\/lab\/pwmtimer$/);

  await expect(page.getByTestId('pwm-answer')).toHaveText('Prescaler 8, top 39999, compare 3000: 50 Hz with a duty cycle of 7.5 %. One step is 0.0025 %.');
  await expect(page.getByTestId('pwm-time')).toHaveText('High for 1.5 ms of every 20 ms. The average is 0.375 V, and one step changes it by 0.000125 V.');
  await auditBoth(page, '/lab/pwmtimer servo', findings);

  await page.getByTestId('pwm-example-1').click();
  await expect(page.getByTestId('pwm-answer')).toHaveText('Prescaler 64, top 249, compare 75: 1000 Hz with a duty cycle of 30 %. One step is 0.4 %.');
  await expect(page.getByTestId('pwm-work')).toHaveText('16 MHz / 64 gives a tick of 4 µs. 250 ticks make one period, so the real frequency is 1000 Hz (exact).');
  await page.getByTestId('pwm-any').click();
  await expect(page.getByTestId('pwm-answer')).toContainText('Prescaler 63, top 253');
  await page.getByTestId('pwm-freq').fill('62500');
  await page.getByTestId('pwm-duty').fill('100');
  await expect(page.getByTestId('pwm-capped')).toHaveText('All 256 counts are in use, and the register ends at 255, so the output is low for one count in every period.');
  await auditBoth(page, '/lab/pwmtimer full register', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('pwm-freq').fill('9000000');
  await expect(page.getByTestId('pwm-answer')).toContainText('top 1, compare 2: 8000000 Hz');
  await page.getByTestId('pwm-clock').fill('4');
  await expect(page.getByTestId('pwm-error')).toHaveText('This frequency is too high for the clock: a period needs at least 2 counts. Showing the last answer that worked.');
  await expect(page.getByTestId('pwm-answer')).toContainText('top 1, compare 2: 8000000 Hz');
  await page.getByTestId('pwm-example-2').click();
  await expect(page.getByTestId('pwm-error')).toHaveCount(0);
  await expect(page.getByTestId('pwm-answer')).toContainText('Prescaler 1, top 3599, compare 2340: 20000 Hz');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=pwmtimer&seed=7');
  const set = practiceSet(7, 5, ['pwmtimer']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('PWM timer');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
