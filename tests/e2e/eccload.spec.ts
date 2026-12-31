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

test('Eccentric load lab: corner stresses, kern, soil pressure, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('kern footing');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 822');
  await page.getByTestId('lab-eccentric').click();
  await expect(page).toHaveURL(/\/lab\/eccload$/);

  await expect(page.getByTestId('ec-answer')).toHaveText('The whole section is compressed: from 40 to 160 kPa.');
  await expect(page.getByTestId('ec-working')).toContainText('6·ex/b = 6 × 0.3 / 3 = 0.6');
  await both(page, '/lab/eccload inside', findings);
  await page.getByTestId('ec-example-1').click();
  await expect(page.getByTestId('ec-answer')).toHaveText('The whole section is compressed: from 0 to 200 kPa.');
  await page.getByTestId('ec-example-2').click();
  await expect(page.getByTestId('ec-answer')).toHaveText('One side is pulled: the stress goes from −80 (tension) to 280 kPa.');
  await expect(page.getByTestId('ec-soil')).toHaveText('Soil cannot pull. The base lifts on one side, only 1.8 m of 3 m stay in contact, and the pressure rises to 333.3 kPa.');
  await both(page, '/lab/eccload outside', findings);
  await page.getByTestId('ec-example-3').click();
  await expect(page.getByTestId('ec-answer')).toHaveText('One side is pulled: the stress goes from −20 (tension) to 220 kPa.');
  await both(page, '/lab/eccload two', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ec-ex').fill('1500');
  await expect(page.getByTestId('ec-error')).toHaveText('ex must be a number in mm, less than b/2 = 1500 mm to either side. Showing the last answer that worked.');
  await expect(page.getByTestId('ec-answer')).toContainText('to 220 kPa');
  await page.getByTestId('ec-ex').fill('0');
  await expect(page.getByTestId('ec-error')).toHaveCount(0);
  await expect(page.getByTestId('ec-answer')).toHaveText('The whole section is compressed: from 40 to 160 kPa.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=eccload&seed=7');
  const set = practiceSet(7, 5, ['eccload']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Eccentric load');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
