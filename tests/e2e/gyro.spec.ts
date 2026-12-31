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

test('Gyroscopic couple lab: size, direction for each move and spin, rolling, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('gyroscopic');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 796');
  await page.getByTestId('lab-gyroscopic').click();
  await expect(page).toHaveURL(/\/lab\/gyro$/);

  await expect(page.getByTestId('gy-answer')).toHaveText('The gyroscopic couple is 54.29 kN·m, and its reaction lifts the nose. Each bearing carries an extra 13.57 kN.');
  await expect(page.getByTestId('gy-step-i')).toHaveText('1. I = m·k² = 8000 × 0.6² = 2880 kg·m².');
  await expect(page.getByTestId('gy-step-w')).toHaveText('2. ω = 2πN ÷ 60 = 2π × 1800 ÷ 60 = 188.5 rad/s.');
  await expect(page.getByTestId('gy-effect')).toHaveText('The push: nose up');
  await both(page, '/lab/gyro left turn', findings);

  // Reversing the spin reverses the push.
  await page.getByTestId('gy-spin-ccw').click();
  await expect(page.getByTestId('gy-effect')).toHaveText('The push: nose down');

  await page.getByTestId('gy-example-2').click();
  await expect(page.getByTestId('gy-answer')).toHaveText('The gyroscopic couple is 27.14 kN·m, and its reaction swings the nose to the right. Each bearing carries an extra 6.786 kN.');
  await expect(page.getByTestId('gy-step-f')).toHaveText('4. Force at each bearing = C ÷ 4 m = 6.786 kN, sideways, in opposite directions at the two ends.');
  await both(page, '/lab/gyro pitching', findings);

  await page.getByTestId('gy-example-3').click();
  await expect(page.getByTestId('gy-answer')).toContainText('There is no gyroscopic couple');
  await expect(page.getByTestId('gy-effect')).toHaveText('No push');
  await both(page, '/lab/gyro rolling', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('gy-example-1').click();
  await page.getByTestId('gy-rpm').fill('0');
  await expect(page.getByTestId('gy-error')).toHaveText('The rotor speed is a number of rev/min above 0, up to 100000. Showing the last answer that worked.');
  await expect(page.getByTestId('gy-answer')).toContainText('10.04 kN·m');
  await page.getByTestId('gy-rpm').fill('1200');
  await expect(page.getByTestId('gy-error')).toHaveCount(0);
  await expect(page.getByTestId('gy-answer')).toContainText('5.022 kN·m');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=gyro&seed=7');
  const set = practiceSet(7, 5, ['gyro']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Gyroscopic couple');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
