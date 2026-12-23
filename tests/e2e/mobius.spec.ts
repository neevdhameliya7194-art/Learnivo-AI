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

test('Möbius lab: circles and lines, three points, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('möbius');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 641');
  await page.getByTestId('lab-möbius').click();
  await expect(page).toHaveURL(/\/lab\/mobius$/);

  await expect(page.getByTestId('mb-answer')).toHaveText('The circle |z − 1| = 1 becomes the line u = 0.5. The inside goes to the side u > 0.5.');
  await expect(page.getByTestId('mb-point').nth(2)).toHaveText('Point 3: 0 → ∞');
  await both(page, '/lab/mobius circle', findings);
  await page.getByTestId('mb-example-2').click();
  await expect(page.getByTestId('mb-answer')).toHaveText('The line y = 0 becomes the circle |w| = 1. The side y > 0 goes to the inside.');
  await expect(page.getByTestId('mb-line').nth(1)).toHaveText('The bottom is 0 at z = −i. This point goes to infinity. Infinity itself goes to w = 1.');
  await page.getByTestId('mb-example-4').click();
  await expect(page.getByTestId('mb-answer')).toContainText('w = −1 / z.');
  await both(page, '/lab/mobius points', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('mb-w3').fill('i');
  await expect(page.getByTestId('mb-error')).toHaveText('The three w points must be different. Showing the last answer that worked.');
  await expect(page.getByTestId('mb-answer')).toContainText('w = −1 / z.');
  await page.getByTestId('mb-w3').fill('inf');
  await expect(page.getByTestId('mb-error')).toHaveCount(0);
  await page.getByTestId('mb-mode-image').click();
  await page.getByTestId('mb-shape-circle').click();
  await page.getByTestId('mb-centre').fill('0');
  await page.getByTestId('mb-radius').fill('2');
  await expect(page.getByTestId('mb-answer')).toHaveText('The circle |z| = 2 becomes the circle |w| = 0.5. The inside goes to the outside.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=mobius&seed=7');
  const set = practiceSet(7, 5, ['mobius']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Möbius transformation');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
