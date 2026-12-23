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

test('Bézier lab: levels, weights, tangent, cutting, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('bernstein');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 660');
  await page.getByTestId('lab-bézier').click();
  await expect(page).toHaveURL(/\/lab\/bezier$/);

  await expect(page.getByTestId('bz-answer')).toHaveText('At t = 0.5 this cubic curve is at (2.5, 2.25). The derivative there is (6, 0), a slope of 0.');
  await expect(page.getByTestId('lab-note')).toHaveText('Level 1: 0.5 × (0, 0) + 0.5 × (1, 3) = (0.5, 1.5). In the same way for the other neighbours: (2.5, 3), (4.5, 1.5).');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Level 3: 0.5 × (1.5, 2.25) + 0.5 × (3.5, 2.25) = (2.5, 2.25). One point is left: it lies on the curve.');
  await expect(page.getByTestId('bz-weights')).toContainText('0.375');
  await expect(page.getByTestId('bz-left')).toHaveText('Before t: (0, 0), (0.5, 1.5), (1.5, 2.25), (2.5, 2.25)');
  await expect(page.getByTestId('bz-right')).toHaveText('After t: (2.5, 2.25), (3.5, 2.25), (4.5, 1.5), (5, 0)');
  await both(page, '/lab/bezier arch', findings);

  await page.getByTestId('bz-more').click();
  await expect(page.getByTestId('bz-t')).toHaveValue('0.6');
  await expect(page.getByTestId('bz-answer')).toContainText('At t = 0.6');
  await page.getByTestId('bz-example-4').click();
  await expect(page.getByTestId('bz-answer')).toContainText('this curve of degree 5');
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/bezier six points', findings);
  await page.getByTestId('bz-example-1').click();
  await expect(page.getByTestId('bz-answer')).toHaveText('At t = 0.25 this quadratic curve is at (1.25, 2.375). The derivative there is (6, 7), a slope of 1.167.');

  // Mistakes keep the last answer.
  await page.getByTestId('bz-t').fill('1.5');
  await expect(page.getByTestId('bz-error')).toHaveText('t must be a number from 0 to 1. Showing the last answer that worked.');
  await expect(page.getByTestId('bz-answer')).toContainText('(1.25, 2.375)');
  await page.getByTestId('bz-t').fill('1');
  await expect(page.getByTestId('bz-error')).toHaveCount(0);
  await expect(page.getByTestId('bz-answer')).toContainText('At t = 1 this quadratic curve is at (8, 2).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=bezier&seed=7');
  const set = practiceSet(7, 5, ['bezier']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Bézier curves');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
