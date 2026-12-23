import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The rolling bearing life lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Rolling bearing life lab: L10, combined loads, roller exponent, reliability, required rating, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('l10');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 581');
  await page.getByTestId('lab-rolling').click();
  await expect(page).toHaveURL(/\/lab\/bearing$/);

  await expect(page.getByTestId('brg-answer')).toHaveText('P = X·Fr = 1 × 5 = 5 kN. L10 = (C/P)^3 = (35.1/5)^3 = 345.9 million revolutions, or 5766 hours at 1000 rpm. This meets the required 5000 hours (it needs C of at least 33.47 kN).');
  await expect(page.getByTestId('brg-working')).toContainText('5.243');
  await expect(page.getByTestId('brg-double')).toHaveText('Doubling the load divides the life by 2^3 = 8; halving it multiplies the life by the same factor.');
  await both(page, '/lab/bearing radial', findings);

  await page.getByTestId('brg-example-1').click();
  await expect(page.getByTestId('brg-answer')).toHaveText('P = X·Fr + Y·Fa = 0.56 × 4 + 1.6 × 1.5 = 4.64 kN. L10 = (C/P)^3 = (30.7/4.64)^3 = 289.6 million revolutions, or 3352 hours at 1440 rpm. This meets the required 3000 hours (it needs C of at least 29.58 kN).');
  await both(page, '/lab/bearing combined', findings);
  await page.getByTestId('brg-example-2').click();
  await expect(page.getByTestId('brg-answer')).toHaveText('P = X·Fr = 1 × 8 = 8 kN. L10 = (C/P)^(10/3) = (60/8)^(10/3) = 825.8 million revolutions, or 18350 hours at 750 rpm. This falls short of the required 20000 hours: choose a bearing with C of at least 61.57 kN, or keep the load below 7.796 kN.');
  await expect(page.getByTestId('brg-double')).toHaveText('Doubling the load divides the life by 2^(10/3) = 10.08; halving it multiplies the life by the same factor.');
  await page.getByTestId('brg-example-3').click();
  await expect(page.getByTestId('brg-answer')).toContainText('at 99% reliability a1 = 0.25, so 86.49 million revolutions or 1441 hours.');
  await page.getByTestId('brg-example-4').click();
  await expect(page.getByTestId('brg-answer')).toContainText('27 million revolutions, or 150 hours at 3000 rpm. This falls short of the required 10000 hours: choose a bearing with C of at least 48.66 kN, or keep the load below 0.9865 kN.');
  await both(page, '/lab/bearing too small', findings);

  // Switch the first example to a roller bearing, then to 95% reliability.
  await page.getByTestId('brg-example-0').click();
  await page.getByTestId('brg-roller').click();
  await expect(page.getByTestId('brg-answer')).toHaveText('P = X·Fr = 1 × 5 = 5 kN. L10 = (C/P)^(10/3) = (35.1/5)^(10/3) = 662.4 million revolutions, or 11040 hours at 1000 rpm. This meets the required 5000 hours (it needs C of at least 27.68 kN).');
  await page.getByTestId('brg-ball').click();
  await page.getByTestId('brg-r').fill('95');
  await expect(page.getByTestId('brg-answer')).toContainText('at 95% reliability a1 = 0.64, so 221.4 million revolutions or 3690 hours. This falls short of the required 5000 hours: choose a bearing with C of at least 38.84 kN, or keep the load below 4.518 kN.');

  // Mistakes keep the last answer.
  await page.getByTestId('brg-r').fill('92');
  await expect(page.getByTestId('brg-error')).toHaveText('The reliability is one of 90, 95, 96, 97, 98 or 99 per cent. Showing the last answer that worked.');
  await expect(page.getByTestId('brg-answer')).toContainText('at 95% reliability a1 = 0.64');
  await page.getByTestId('brg-r').fill('90');
  await page.getByTestId('brg-x').fill('0');
  await expect(page.getByTestId('brg-error')).toHaveText('The equivalent load X·Fr + Y·Fa must be more than 0: give a load and a factor that is not 0. Showing the last answer that worked.');
  await page.getByTestId('brg-x').fill('1');
  await expect(page.getByTestId('brg-error')).toHaveCount(0);
  await expect(page.getByTestId('brg-answer')).toHaveText('P = X·Fr = 1 × 5 = 5 kN. L10 = (C/P)^3 = (35.1/5)^3 = 345.9 million revolutions, or 5766 hours at 1000 rpm. This meets the required 5000 hours (it needs C of at least 33.47 kN).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=bearing&seed=7');
  const set = practiceSet(7, 5, ['bearing']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Rolling bearing life');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
