import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Fourier series lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Fourier series lab: coefficients, partial sums, Parseval, Gibbs, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('fourier');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 146');
  await page.getByTestId('lab-fourier').click();
  await expect(page).toHaveURL(/\/lab\/fourier$/);

  await expect(page.getByTestId('fs-answer')).toHaveText('With harmonics up to n = 9: value at t = 0.25T is 1.063 (the wave itself: 1).');
  await expect(page.getByTestId('fs-formula')).toHaveText('b_n = 4A/(nπ) for odd n, 0 for even n');
  await expect(page.getByTestId('fs-terms')).toContainText('1.273');
  await expect(page.getByTestId('fs-power')).toHaveText("These 5 terms carry 95.96% of the wave's average power (A²), by Parseval's theorem.");
  await expect(page.getByTestId('fs-peak')).toContainText('Highest point of the partial sum: 1.182');
  await both(page, '/lab/fourier square', findings);

  await page.getByTestId('fs-n-1').click();
  await expect(page.getByTestId('fs-answer')).toHaveText('With harmonics up to n = 1: value at t = 0.25T is 1.273 (the wave itself: 1).');
  await expect(page.getByTestId('fs-power')).toHaveText("This term carries 81.06% of the wave's average power (A²), by Parseval's theorem.");

  await page.getByTestId('fs-triangle').click();
  await page.getByTestId('fs-amp').fill('2');
  await page.getByTestId('fs-n-3').click();
  await page.getByTestId('fs-harmonics').fill('5');
  await expect(page.getByTestId('fs-answer')).toHaveText('With harmonics up to n = 5: value at t = 0.25T is 1.866 (the wave itself: 2).');
  await expect(page.getByTestId('fs-peak')).toContainText('converges quickly');

  await page.getByTestId('fs-sawtooth').click();
  await page.getByTestId('fs-amp').fill('1');
  await page.getByTestId('fs-at').fill('0.4');
  await expect(page.getByTestId('fs-answer')).toHaveText('With harmonics up to n = 5: value at t = 0.4T is 0.9723 (the wave itself: 0.8).');
  await both(page, '/lab/fourier sawtooth', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('fs-harmonics').fill('0');
  await expect(page.getByTestId('fs-error')).toContainText('Include harmonics up to a whole number from 1 to 99.');
  await expect(page.getByTestId('fs-answer')).toContainText('0.9723');
  await page.getByTestId('fs-harmonics').fill('5');
  await expect(page.getByTestId('fs-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=fourier&seed=7');
  const set = practiceSet(7, 5, ['fourier']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Fourier series coefficients');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
