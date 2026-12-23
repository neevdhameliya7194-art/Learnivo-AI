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

test('Spinning tank lab: surface, spilling, dry floor, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('paraboloid');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 575');
  await page.getByTestId('lab-spinning').click();
  await expect(page).toHaveURL(/\/lab\/vortex$/);

  await expect(page.getByTestId('fv-answer')).toHaveText('The liquid stands 75.15 cm high at the wall and 24.85 cm at the centre. Nothing spills.');
  await expect(page.getByTestId('fv-line').nth(1)).toHaveText('Height of the paraboloid: ω²R² ÷ 2g = 50.3 cm.');
  await expect(page.getByTestId('fv-line').nth(5)).toHaveText('Pressure on the floor above the air: 2.438 kPa at the centre and 7.372 kPa at the wall.');
  await both(page, '/lab/vortex gentle', findings);

  await page.getByTestId('fv-example-1').click();
  await expect(page.getByTestId('fv-line').nth(4)).toHaveText('Spilled: 7.375 litres of 56.55 litres.');
  await page.getByTestId('fv-example-2').click();
  await expect(page.getByTestId('fv-answer')).toHaveText('The liquid stands 51.59 cm high at the wall and leaves a dry circle of radius 7.109 cm. Nothing spills.');
  await both(page, '/lab/vortex dry floor', findings);
  await page.getByTestId('fv-example-3').click();
  await expect(page.getByTestId('fv-answer')).toHaveText('The liquid stands 100 cm high at the wall and leaves a dry circle of radius 10.64 cm. 24.85 litres spilled.');

  // Mistakes keep the last answer.
  await page.getByTestId('fv-depth').fill('120');
  await expect(page.getByTestId('fv-error')).toHaveText('The depth at rest must be above 0 and at most the height of the cylinder. Showing the last answer that worked.');
  await expect(page.getByTestId('fv-answer')).toContainText('24.85 litres spilled.');
  await page.getByTestId('fv-depth').fill('50');
  await page.getByTestId('fv-rpm').fill('0');
  await expect(page.getByTestId('fv-error')).toHaveCount(0);
  await expect(page.getByTestId('fv-answer')).toHaveText('At rest the liquid is 50 cm deep everywhere.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=vortex&seed=7');
  const set = practiceSet(7, 5, ['vortex']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Forced vortex');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
