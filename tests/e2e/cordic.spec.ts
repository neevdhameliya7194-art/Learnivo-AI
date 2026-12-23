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

test('CORDIC lab: rotation, vectoring, steps, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('cordic');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 583');
  await page.getByTestId('lab-cordic').click();
  await expect(page).toHaveURL(/\/lab\/cordic$/);

  await expect(page.getByTestId('cd-answer')).toHaveText('After 8 steps: cos 30° ≈ 0.863705 and sin 30° ≈ 0.503998.');
  await expect(page.getByTestId('lab-note')).toHaveText('Start on the x-axis with x = K = 0.607259, y = 0, and the whole angle z = 30° still to turn.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('i = 1: z is negative, so turn clockwise by 26.565051°. Shift x and y right by 1 bit and add and subtract: x = 0.910889, y = 0.30363, z = 11.565051°.');
  await expect(page.getByTestId('cd-table')).toContainText('−26.565051');
  await expect(page.getByTestId('cd-line').nth(2)).toHaveText('Left over: −0.264861°. It can never be more than the last turn, 0.447614°.');
  await both(page, '/lab/cordic rotate', findings);

  await page.getByTestId('cd-example-1').click();
  await expect(page.getByTestId('cd-answer')).toHaveText('After 6 steps: cos −70° ≈ 0.341691 and sin −70° ≈ −0.939812.');
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/cordic down', findings);
  await page.getByTestId('cd-example-2').click();
  await expect(page.getByTestId('cd-answer')).toHaveText('After 10 steps: length ≈ 4.999997 and angle ≈ 53.197287°.');
  await expect(page.getByTestId('cd-angle')).toHaveCount(0);
  await page.getByTestId('lab-next').click();
  await both(page, '/lab/cordic vector', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('cd-x').fill('0');
  await expect(page.getByTestId('cd-error')).toHaveText('x must be above 0 and at most 1000. A vector on the left side is mirrored first. Showing the last answer that worked.');
  await expect(page.getByTestId('cd-answer')).toHaveText('After 10 steps: length ≈ 4.999997 and angle ≈ 53.197287°.');
  await page.getByTestId('cd-mode-rotate').click();
  await page.getByTestId('cd-steps').fill('3');
  await expect(page.getByTestId('cd-error')).toHaveCount(0);
  await expect(page.getByTestId('cd-answer')).toHaveText('After 3 steps: cos 30° ≈ 0.843661 and sin 30° ≈ 0.536875.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=cordic&seed=7');
  const set = practiceSet(7, 5, ['cordic']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('CORDIC');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
