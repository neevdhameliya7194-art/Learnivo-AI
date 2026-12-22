import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The fillet weld lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Fillet weld lab: throat, total length, balanced edge welds, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('fillet');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 531');
  await page.getByTestId('lab-fillet').click();
  await expect(page).toHaveURL(/\/lab\/weld$/);

  await expect(page.getByTestId('wd-answer')).toHaveText('Weld A (28.4 mm from the centroid) 329 mm and weld B (71.6 mm) 138 mm: 442 mm of 6 mm fillet carries 150 kN.');
  const lines = page.getByTestId('wd-line');
  await expect(lines.nth(0)).toHaveText('1. Throat t = 0.707 × s = 0.707 × 6 = 4.242 mm.');
  await expect(lines.nth(2)).toHaveText('3. Total effective length L = P/q = 150000/339.4 = 442 mm.');
  await expect(lines.nth(3)).toHaveText('4. No moment about the centroid: la × 28.4 = lb × 71.6, so la = L × b/(a + b) = 316.5 mm and lb = L × a/(a + b) = 125.5 mm.');
  await both(page, '/lab/weld angle', findings);

  await page.getByTestId('wd-example-1').click();
  await expect(page.getByTestId('wd-answer')).toHaveText('Weld A (50 mm from the centroid) 88.27 mm and weld B (50 mm) 88.27 mm: 151.5 mm of 10 mm fillet carries 60 kN.');
  await page.getByTestId('wd-example-2').click();
  await expect(page.getByTestId('wd-answer')).toHaveText('Weld A (60 mm from the centroid) 330 mm and weld B (140 mm) 141.4 mm: 471.5 mm of 12 mm fillet carries 400 kN.');
  await expect(lines.nth(4)).toHaveText('5. No crater allowance is added, so lay the effective lengths.');
  await both(page, '/lab/weld unequal angle', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('wd-s').fill('0.5');
  await expect(page.getByTestId('wd-error')).toContainText('The weld size s is 1 to 50 mm.');
  await expect(page.getByTestId('wd-answer')).toContainText('471.5 mm of 12 mm fillet');
  await page.getByTestId('wd-s').fill('6');
  await expect(page.getByTestId('wd-error')).toHaveCount(0);
  await expect(page.getByTestId('wd-answer')).toHaveText('Weld A (60 mm from the centroid) 660.1 mm and weld B (140 mm) 282.9 mm: 943 mm of 6 mm fillet carries 400 kN.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=weld&seed=7');
  const set = practiceSet(7, 5, ['weld']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Fillet welded joints');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
