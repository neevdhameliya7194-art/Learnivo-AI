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

test('Circle of curvature lab: parabola, ellipse, inflection, own curve, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('curvature');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 806');
  await page.getByTestId('lab-circle').click();
  await expect(page).toHaveURL(/\/lab\/curvature$/);

  await expect(page.getByTestId('cv-name')).toHaveText('y = x²');
  await expect(page.getByTestId('cv-answer')).toHaveText('At (0.5, 0.25) the radius of curvature is 1.414, and the circle’s centre is (−0.5, 1.25).');
  await expect(page.getByTestId('cv-step-1')).toHaveText('1. At x = 0.5: y′ = 1 and y″ = 2.');
  await expect(page.getByTestId('cv-step-4')).toHaveText('4. X = x − y′(1 + y′²)/y″ = 0.5 − 1 × 1 = −0.5, and Y = y + (1 + y′²)/y″ = 0.25 + 1 = 1.25.');
  await both(page, '/lab/curvature parabola', findings);
  await page.getByTestId('cv-example-1').click();
  await expect(page.getByTestId('cv-answer')).toHaveText('At (5, 0) the radius of curvature is 1.8, and the circle’s centre is (3.2, 0).');
  await both(page, '/lab/curvature ellipse', findings);
  await page.getByTestId('cv-example-2').click();
  await expect(page.getByTestId('cv-answer')).toHaveText('At (0, 0) the curvature is 0: the curve is momentarily straight, so there is no circle.');
  await expect(page.getByTestId('cv-step-4')).toHaveCount(0);
  await both(page, '/lab/curvature inflection', findings);
  await page.getByTestId('cv-example-3').click();
  await expect(page.getByTestId('cv-answer')).toHaveText('At (3.142, 2) the radius of curvature is 4, and the circle’s centre is (3.142, −2).');
  await page.getByTestId('cv-kind-catenary').click();
  await expect(page.getByTestId('cv-name')).toHaveText('y = 2 cosh(x/2)');

  // Mistakes keep the last answer.
  await page.getByTestId('cv-p').fill('0');
  await expect(page.getByTestId('cv-error')).toHaveText('Sizes are numbers from 0.1 to 100. Showing the last answer that worked.');
  await expect(page.getByTestId('cv-answer')).toContainText('4.762');
  await page.getByTestId('cv-p').fill('1');
  await page.getByTestId('cv-at').fill('0');
  await expect(page.getByTestId('cv-error')).toHaveCount(0);
  await expect(page.getByTestId('cv-answer')).toHaveText('At (0, 1) the radius of curvature is 1, and the circle’s centre is (0, 2).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=curvature&seed=7');
  const set = practiceSet(7, 5, ['curvature']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Radius of curvature');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
