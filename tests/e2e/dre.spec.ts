import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The defect removal efficiency lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Defect removal efficiency lab: overall and per-step DRE, density, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('escaped');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 397');
  await page.getByTestId('lab-defect').click();
  await expect(page).toHaveURL(/\/lab\/dre$/);

  await expect(page.getByTestId('dre-answer')).toHaveText('DRE = 90.91%: 100 of 110 defects removed before release, 10 escaped to users (0.5 per KLOC).');
  await expect(page.getByTestId('dre-steps-out')).toContainText('Design review: DRE = 18 / (18 + 30 found in Code inspection) = 37.5%.');
  await expect(page.getByTestId('dre-steps-out')).toContainText('System test: DRE = 15 / (15 + 10 found after release) = 60%.');
  await expect(page.getByTestId('dre-steps-out')).toContainText('Weakest filter: Design review (37.5%).');
  await expect(page.getByTestId('dre-density')).toHaveText('Defect density 5.5 per KLOC in all; 0.5 per KLOC reached users.');
  await both(page, '/lab/dre five filters', findings);

  await page.getByTestId('dre-example-1').click();
  await expect(page.getByTestId('dre-answer')).toHaveText('DRE = 75%: 75 of 100 defects removed before release, 25 escaped to users (3.125 per KLOC).');
  await expect(page.getByTestId('dre-steps-out')).toContainText('Unit test: DRE = 40 / (40 + 35 found in System test) = 53.33%.');
  await page.getByTestId('dre-example-2').click();
  await expect(page.getByTestId('dre-answer')).toHaveText('DRE = 97.5%: 117 of 120 defects removed before release, 3 escaped to users (0.2 per KLOC).');
  await expect(page.getByTestId('dre-steps-out')).toContainText('Weakest filter: Design inspection (42.86%).');
  await both(page, '/lab/dre strong inspections', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('dre-example-0').click();
  await page.getByTestId('dre-field').fill('-1');
  await expect(page.getByTestId('dre-error')).toContainText('The defects found after release must be a whole number from 0 to 100,000. Showing the last answer that worked.');
  await expect(page.getByTestId('dre-answer')).toContainText('DRE = 90.91%');
  await page.getByTestId('dre-steps').fill('Review 12\nReview 4');
  await page.getByTestId('dre-field').fill('0');
  await expect(page.getByTestId('dre-error')).toContainText('The step "Review" appears twice: give each step a different name.');
  await page.getByTestId('dre-steps').fill('Review 12\nTest 4');
  await expect(page.getByTestId('dre-error')).toHaveCount(0);
  await expect(page.getByTestId('dre-answer')).toHaveText('DRE = 100%: 16 of 16 defects removed before release, 0 escaped to users (0 per KLOC).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=dre&seed=7');
  const set = practiceSet(7, 5, ['dre']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Defect removal efficiency');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
