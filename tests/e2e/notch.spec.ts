import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The notches and weirs lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Notches and weirs lab: rectangular, V-notch, trapezoidal, Francis, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('weirs');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 214');
  await page.getByTestId('lab-notches').click();
  await expect(page).toHaveURL(/\/lab\/notch$/);

  await expect(page.getByTestId('nw-answer')).toHaveText('Discharge 0.5823 m³/s (582.3 L/s) over the rectangular notch with 30 cm of head.');
  await expect(page.getByTestId('nw-line').nth(1)).toHaveText('Q = (2/3) C_d b √(2g) H^1.5 = (2/3) × 0.6 × 2 × 4.429 × 0.3^1.5 = 0.5823 m³/s');
  await expect(page.getByTestId('nw-line').nth(4)).toHaveText('A 1% error in measuring H gives about a 1.5% error in Q');
  await both(page, '/lab/notch rectangular', findings);

  await page.getByTestId('nw-example-1').click();
  await expect(page.getByTestId('nw-answer')).toHaveText('Discharge 0.02536 m³/s (25.36 L/s) over the V-notch with 20 cm of head.');
  await expect(page.getByTestId('nw-line').nth(3)).toHaveText('A 1% error in measuring H gives about a 2.5% error in Q');
  await expect(page.getByTestId('nw-b')).toHaveCount(0);
  await page.getByTestId('nw-example-2').click();
  await expect(page.getByTestId('nw-answer')).toHaveText('Discharge 0.0917 m³/s (91.7 L/s) over the trapezoidal notch with 20 cm of head.');
  await expect(page.getByTestId('nw-line').nth(3)).toHaveText('Total Q = 0.0655 + 0.0262 = 0.0917 m³/s');
  await both(page, '/lab/notch trapezoidal', findings);
  await page.getByTestId('nw-example-3').click();
  await expect(page.getByTestId('nw-line').nth(3)).toHaveText('Francis check with n = 2 end contractions: Q = 1.84 (b − 0.1 n H) H^1.5 = 1.84 × 0.95 × 0.25^1.5 = 0.2185 m³/s');

  // Mistakes keep the last answer.
  await page.getByTestId('nw-n').fill('3');
  await expect(page.getByTestId('nw-error')).toContainText('The number of end contractions is 0, 1 or 2.');
  await expect(page.getByTestId('nw-answer')).toContainText('Discharge 0.2289 m³/s');
  await page.getByTestId('nw-n').fill('2');
  await expect(page.getByTestId('nw-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=notch&seed=7');
  const set = practiceSet(7, 5, ['notch']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Notches and weirs');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
