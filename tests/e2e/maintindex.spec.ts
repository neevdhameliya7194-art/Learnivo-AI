import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The maintainability index lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('maintainability index lab: three modules, the length targets, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('maintainability');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 545');
  await page.getByTestId('lab-maintainability').click();
  await expect(page).toHaveURL(/\/lab\/maintindex$/);

  await expect(page.getByTestId('mi-answer')).toHaveText("MI = 171 − 38.03 − 2.76 − 85.83 = 44.38: difficult to maintain (below 65). On Visual Studio's 0–100 scale it is 25.95, green.");
  await expect(page.getByTestId('mi-targets')).toContainText('MI stays at 65 or above up to about 56 lines, with the same volume and complexity.');
  await expect(page.getByTestId('mi-targets')).toContainText('MI stays at 85 or above up to about 16 lines');
  await expect(page.getByTestId('mi-targets')).toContainText('The biggest cost here is the lines of code: 85.83 points.');
  await both(page, '/lab/maintindex mid-sized', findings);

  await page.getByTestId('mi-example-1').click();
  await expect(page.getByTestId('mi-answer')).toHaveText("MI = 171 − 23.95 − 0.46 − 37.3 = 109.3: highly maintainable (85 or more). On Visual Studio's 0–100 scale it is 63.91, green.");
  await page.getByTestId('mi-example-2').click();
  await expect(page.getByTestId('mi-answer')).toHaveText("MI = 171 − 56.26 − 18.4 − 129.7 = −33.37: difficult to maintain (below 65). On Visual Studio's 0–100 scale it is 0, red.");
  await both(page, '/lab/maintindex huge module', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('mi-complexity').fill('2.5');
  await expect(page.getByTestId('mi-error')).toHaveText('Cyclomatic complexity must be a whole number from 1 to 10,000. Showing the last answer that worked.');
  await expect(page.getByTestId('mi-answer')).toContainText('= −33.37');
  await page.getByTestId('mi-complexity').fill('500');
  await expect(page.getByTestId('mi-error')).toHaveCount(0);
  await expect(page.getByTestId('mi-targets')).toContainText('No length reaches 65: volume and complexity alone already take MI below it.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=maintindex&seed=7');
  const set = practiceSet(7, 5, ['maintindex']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Maintainability index');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
