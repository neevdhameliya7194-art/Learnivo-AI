import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The tank-draining lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Draining a tank lab: cylinder, hemisphere, two levels, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('torricelli');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 466');
  await page.getByTestId('lab-draining').click();
  await expect(page).toHaveURL(/\/lab\/tankdrain$/);

  await expect(page.getByTestId('td-answer')).toHaveText('The level falls from 5 m to 0 m in 168.3 s (2.805 min) through the 40 cm orifice.');
  await expect(page.getByTestId('td-line').nth(2)).toHaveText('T = 2A (√H1 − √H2) / (C_d a √(2g)) = 2 × 12.57 × (√5 − √0) / 0.334 = 168.3 s');
  await expect(page.getByTestId('td-line').nth(5)).toHaveText('Half the head (to 2.5 m) goes in 49.29 s; emptying completely would take 168.3 s');
  await both(page, '/lab/tankdrain cylinder', findings);

  await page.getByTestId('td-example-1').click();
  await expect(page.getByTestId('td-answer')).toHaveText('The level falls from 2 m to 0 m in 3179 s (52.98 min) through the 5 cm orifice.');
  await expect(page.getByTestId('td-line').nth(2)).toHaveText('T = π/(C_d a √(2g)) × [(4/3) R (H1^1.5 − H2^1.5) − (2/5)(H1^2.5 − H2^2.5)] = 602 × [7.542 − 2.263] = 3179 s');
  await both(page, '/lab/tankdrain hemisphere', findings);

  await page.getByTestId('td-example-2').click();
  await expect(page.getByTestId('td-answer')).toHaveText('The level falls from 3 m to 1 m in 853 s (14.22 min) through the 5 cm orifice.');
  await expect(page.getByTestId('td-line').nth(4)).toHaveText('Volume drained 6.283 m³; average discharge 7.366 L/s, less than at the start because the head keeps falling');

  // Mistakes keep the last answer.
  await page.getByTestId('td-h2').fill('5');
  await expect(page.getByTestId('td-error')).toContainText('The final head H2 must be below the starting head H1.');
  await expect(page.getByTestId('td-answer')).toContainText('in 853 s');
  await page.getByTestId('td-h2').fill('1');
  await expect(page.getByTestId('td-error')).toHaveCount(0);
  await page.getByTestId('td-shape-hemisphere').click();
  await expect(page.getByTestId('td-error')).toContainText('A hemispherical bowl holds water only up to its radius');
  await page.getByTestId('td-example-3').click();
  await expect(page.getByTestId('td-answer')).toHaveText('The level falls from 0.75 m to 0 m in 1005 s (16.75 min) through the 4 cm orifice.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=tankdrain&seed=7');
  const set = practiceSet(7, 5, ['tankdrain']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Draining a tank through an orifice');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
