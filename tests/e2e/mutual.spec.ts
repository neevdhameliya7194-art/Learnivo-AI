import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The coupled coils lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Coupled coils lab: M, series and parallel, aiding and opposing, energy, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('inductance');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 302');
  await page.getByTestId('lab-coupled').click();
  await expect(page).toHaveURL(/\/lab\/mutual$/);

  await expect(page.getByTestId('mi-answer')).toHaveText('M = 40 mH, so the series aiding pair acts as 330 mH and stores 660 mJ at 2 A.');
  await expect(page.getByTestId('mi-step-3')).toHaveText('4. Parallel aiding: L = (L1 L2 − M²)/(L1 + L2 − 2M) = 8400/170 = 49.41 mH.');
  await both(page, '/lab/mutual series aiding', findings);

  await page.getByTestId('mi-conn-po').click();
  await expect(page.getByTestId('mi-answer')).toHaveText('M = 40 mH, so the parallel opposing pair acts as 25.45 mH and stores 50.91 mJ at 2 A.');
  await both(page, '/lab/mutual parallel opposing', findings);
  await page.getByTestId('mi-example-1').click();
  await expect(page.getByTestId('mi-answer')).toHaveText('M = 30 mH, so the series opposing pair acts as 40 mH and stores 45 mJ at 1.5 A.');
  await page.getByTestId('mi-example-3').click();
  await expect(page.getByTestId('mi-answer')).toHaveText('M = 30 mH, so the parallel aiding pair acts as 30 mH and stores 15 mJ at 1 A.');
  await expect(page.getByTestId('mi-step-3')).toHaveText('4. Parallel aiding: L1 L2 − M² and L1 + L2 − 2M are both 0, because the coils are identical and perfectly coupled. They share the current equally, so L = (L1 + M)/2 = 30 mH.');

  // Mistakes keep the last answer.
  await page.getByTestId('mi-k').fill('1.5');
  await expect(page.getByTestId('mi-error')).toHaveText('The coupling coefficient k is from 0 (no coupling) to 1 (every flux line links both coils). Showing the last answer that worked.');
  await expect(page.getByTestId('mi-answer')).toContainText('acts as 30 mH');
  await page.getByTestId('mi-k').fill('0.6');
  await page.getByTestId('mi-l1').fill('10');
  await page.getByTestId('mi-l2').fill('10');
  await page.getByTestId('mi-i').fill('3');
  await expect(page.getByTestId('mi-error')).toHaveCount(0);
  await expect(page.getByTestId('mi-answer')).toHaveText('M = 6 mH, so the parallel aiding pair acts as 8 mH and stores 36 mJ at 3 A.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=mutual&seed=7');
  const set = practiceSet(7, 5, ['mutual']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Mutual inductance');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
