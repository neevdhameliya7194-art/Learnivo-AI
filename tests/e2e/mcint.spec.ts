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

test('Monte Carlo integration lab: points, errors, band, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('monte carlo');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 806');
  await page.getByTestId('lab-monte').click();
  await expect(page).toHaveURL(/\/lab\/mcint$/);

  await expect(page.getByTestId('mc-answer')).toHaveText('319 of 400 points are under the curve: area ≈ 3.19. The mean value method gives 3.183; exact is 3.142.');
  await expect(page.getByTestId('mc-band')).toHaveText('After 400 points: 3.19 ± 0.158. For one more correct digit you need about 100 times as many points.');
  await both(page, '/lab/mcint circle', findings);
  await page.getByTestId('mc-again').click();
  await expect(page.getByTestId('mc-seed')).toHaveValue('2');
  await expect(page.getByTestId('mc-answer')).toContainText('316 of 400 points are under the curve: area ≈ 3.16.');
  await page.getByTestId('mc-seed').fill('1');
  await page.getByTestId('mc-bell').click();
  await page.getByTestId('mc-n-1600').click();
  await expect(page.getByTestId('mc-answer')).toHaveText('718 of 1600 points are under the curve: area ≈ 0.8975. The mean value method gives 0.87; exact is 0.8821.');
  await page.getByTestId('mc-mean').click();
  await expect(page.getByTestId('mc-band')).toContainText('After 1600 points: 0.87 ± 0.0332.');
  await both(page, '/lab/mcint bell', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('mc-n').fill('9');
  await expect(page.getByTestId('mc-error')).toHaveText('The number of points must be 10 to 5000. Showing the last answer that worked.');
  await expect(page.getByTestId('mc-answer')).toContainText('718 of 1600');
  await page.getByTestId('mc-n').fill('10');
  await expect(page.getByTestId('mc-error')).toHaveCount(0);
  await expect(page.getByTestId('mc-answer')).toContainText('of 10 points are under the curve');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=mcint&seed=7');
  const set = practiceSet(7, 5, ['mcint']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Monte Carlo integration');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
