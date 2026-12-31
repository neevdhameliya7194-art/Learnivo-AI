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

test('Notch filter lab: hum, width against speed, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('mains hum recording');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 804');
  await page.getByTestId('lab-notch').click();
  await expect(page).toHaveURL(/\/lab\/notchfilt$/);

  await expect(page.getByTestId('nof-answer')).toHaveText('The filter removes 50 Hz completely and keeps 100% of a 5 Hz signal. It needs about 368 ms to settle.');
  await expect(page.getByTestId('nof-equation')).toHaveText('y[n] = 0.9755·x[n] − 1.578·x[n−1] + 0.9755·x[n−2] + 1.578·y[n−1] − 0.951·y[n−2]');
  await expect(page.getByTestId('nof-edges')).toHaveText('The gain is below 70.7% (−3 dB) from 48.03 to 52.03 Hz, 4 Hz wide.');
  await both(page, '/lab/notchfilt hum', findings);
  await page.getByTestId('nof-example-1').click();
  await expect(page.getByTestId('nof-answer')).toHaveText('The filter removes 50 Hz completely and keeps 99.8% of a 5 Hz signal. It needs about 48 ms to settle.');
  await page.getByTestId('nof-example-2').click();
  await expect(page.getByTestId('nof-answer')).toHaveText('The filter removes 50 Hz completely and keeps 46.25% of a 45 Hz signal. It needs about 74 ms to settle.');
  await both(page, '/lab/notchfilt close', findings);
  // Mistakes keep the last answer.
  await page.getByTestId('nof-f0').fill('300');
  await expect(page.getByTestId('nof-error')).toHaveText('Remove a frequency from 5 to 225 Hz at this sampling rate. Showing the last answer that worked.');
  await expect(page.getByTestId('nof-answer')).toContainText('46.25%');
  await page.getByTestId('nof-f0').fill('60');
  await expect(page.getByTestId('nof-error')).toHaveCount(0);
  await expect(page.getByTestId('nof-answer')).toContainText('removes 60 Hz completely');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=notchfilt&seed=7');
  const set = practiceSet(7, 5, ['notchfilt']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Digital notch filter');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
