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

test('Slider-crank lab: motion, forces, turning the crank, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('piston displacement');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 547');
  await page.getByTestId('lab-slider-crank').click();
  await expect(page).toHaveURL(/\/lab\/slidercrank$/);

  await expect(page.getByTestId('sk-answer')).toHaveText('At 30° the piston is 8.267 mm from top dead centre, moving towards the crank at 9.568 m/s. Acceleration 4910 m/s².');
  await expect(page.getByTestId('sk-line').nth(5)).toHaveText('The piston is fastest at θ = 76.72°, before the crank reaches 90°: 16.19 m/s. There its acceleration is 0.');
  await both(page, '/lab/slidercrank car engine', findings);
  await page.getByTestId('sk-forward').click();
  await expect(page.getByTestId('sk-deg')).toHaveValue('45');
  await expect(page.getByTestId('sk-answer')).toContainText('At 45° the piston is 17.79 mm from top dead centre');
  await page.getByTestId('sk-example-1').click();
  await expect(page.getByTestId('sk-line').nth(6)).toHaveText('Piston effort = gas force − m·a = 15000 − 1473 = 13530 N.');
  await both(page, '/lab/slidercrank gas force', findings);
  await page.getByTestId('sk-example-2').click();
  await expect(page.getByTestId('sk-line').nth(8)).toHaveText('Crank torque = effort × r·sin(θ + φ)/cos φ = −179.5 N·m. It is negative: the crank is driving the piston.');
  await page.getByTestId('sk-example-3').click();
  await expect(page.getByTestId('sk-line').nth(3)).toHaveText('v = ωr·sin(θ + φ)/cos φ = 1.71 m/s. The usual ωr(sin θ + sin 2θ/2n) gives 1.87 m/s.');
  await both(page, '/lab/slidercrank short rod', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('sk-L').fill('120');
  await expect(page.getByTestId('sk-error')).toHaveText('The connecting rod must be 1.5 to 10 times the crank radius: 150 to 1000 mm. Showing the last answer that worked.');
  await expect(page.getByTestId('sk-answer')).toContainText('At 120° the piston is 175.5 mm');
  await page.getByTestId('sk-L').fill('400');
  await expect(page.getByTestId('sk-error')).toHaveCount(0);
  await expect(page.getByTestId('sk-line').first()).toHaveText('n = L/r = 4 and ω = 2πN/60 = 31.42 rad/s.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=slidercrank&seed=7');
  const set = practiceSet(7, 5, ['slidercrank']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Slider-crank mechanism');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
