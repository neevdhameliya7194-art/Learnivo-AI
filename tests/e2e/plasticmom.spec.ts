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

test('Plastic moment lab: rectangle, I-section, T-section, tube, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('shape factor');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 818');
  await page.getByTestId('lab-plastic').click();
  await expect(page).toHaveURL(/\/lab\/plasticmom$/);

  await expect(page.getByTestId('pm-answer')).toHaveText('The section first yields at 166.7 kN·m and becomes a plastic hinge at 250 kN·m. Shape factor 1.5.');
  await expect(page.getByTestId('pm-z')).toHaveText('2. Elastic modulus Z = I ÷ y = 6.667 × 10⁷ ÷ 100 = 666700 mm³.');
  await expect(page.getByTestId('pm-s')).toHaveText('3. Plastic modulus S = bd² ÷ 4 = 100 × 200² ÷ 4 = 1 × 10⁶ mm³.');
  await expect(page.getByTestId('pm-reserve')).toHaveText('5. Shape factor S ÷ Z = 1.5, so the section carries 50% more after it first yields.');
  await both(page, '/lab/plasticmom rectangle', findings);
  await page.getByTestId('pm-example-1').click();
  await expect(page.getByTestId('pm-answer')).toContainText('Shape factor 1.134.');
  await page.getByTestId('pm-example-2').click();
  await expect(page.getByTestId('pm-answer')).toHaveText('The section first yields at 7.594 kN·m and becomes a plastic hinge at 13.75 kN·m. Shape factor 1.811.');
  await expect(page.getByTestId('pm-axes')).toHaveText('1. Area 2000 mm². The centroid is 77.5 mm above the bottom, and the axis that halves the area is 100 mm above it.');
  await both(page, '/lab/plasticmom t-section', findings);
  await page.getByTestId('pm-example-3').click();
  await expect(page.getByTestId('pm-answer')).toContainText('Shape factor 1.338.');
  await both(page, '/lab/plasticmom tube', findings);
  // Mistakes keep the last answer.
  await page.getByTestId('pm-dims').fill('100 120');
  await expect(page.getByTestId('pm-error')).toHaveText('The inner diameter must be smaller than the outer one. Use 0 for a solid bar. Showing the last answer that worked.');
  await expect(page.getByTestId('pm-answer')).toContainText('Shape factor 1.338.');
  await page.getByTestId('pm-dims').fill('100 0');
  await expect(page.getByTestId('pm-error')).toHaveCount(0);
  await expect(page.getByTestId('pm-answer')).toContainText('Shape factor 1.698.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=plasticmom&seed=7');
  const set = practiceSet(7, 5, ['plasticmom']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Plastic moment and shape factor');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
