import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The four-bar linkage lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Four-bar linkage lab: Grashof types, positions, circuits, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('grashof');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 534');
  await page.getByTestId('lab-four-bar').click();
  await expect(page).toHaveURL(/\/lab\/fourbar$/);

  await expect(page.getByTestId('fb-answer')).toHaveText('Crank-rocker; at θ2 = 60°: θ3 = 18.38°, θ4 = 64.94°, μ = 46.57°.');
  await expect(page.getByTestId('fb-line').nth(4)).toHaveText('With ω2 = 10 rad/s: ω3 = aω2 sin(θ4 − θ2) ÷ (b sin(θ3 − θ4)) = −0.3956 rad/s, ω4 = aω2 sin(θ2 − θ3) ÷ (c sin(θ4 − θ3)) = 4.573 rad/s');
  await expect(page.getByTestId('fb-line').nth(6)).toHaveText('The rocker swings from θ4 = 54.9° to 128.7° (73.78°), at crank angles 24.15° and −128.7°; time ratio = 1.356');
  await both(page, '/lab/fourbar crank-rocker', findings);

  await page.getByTestId('fb-forward').click();
  await expect(page.getByTestId('fb-answer')).toHaveText('Crank-rocker; at θ2 = 75°: θ3 = 18.25°, θ4 = 72.3°, μ = 54.06°.');
  await page.getByTestId('fb-back').click();
  await page.getByTestId('fb-crossed').click();
  await expect(page.getByTestId('fb-answer')).toHaveText('Crank-rocker; at θ2 = 60°: θ3 = −65.2°, θ4 = −111.8°, μ = 46.57°.');
  await page.getByTestId('fb-open').click();

  await page.getByTestId('fb-example-1').click();
  await expect(page.getByTestId('fb-answer')).toHaveText('Double-crank; at θ2 = 45°: θ3 = −42.66°, θ4 = 19.51°, μ = 62.17°.');
  await page.getByTestId('fb-example-2').click();
  await expect(page.getByTestId('fb-answer')).toHaveText('Grashof double-rocker; at θ2 = 80°: θ3 = 27.16°, θ4 = 121.5°, μ = 94.33°.');
  await expect(page.getByTestId('fb-line').nth(2)).toHaveText('The crank can only reach 54.31° ≤ |θ2| ≤ 100.3°, where the coupler and output can still meet');
  await page.getByTestId('fb-example-3').click();
  await expect(page.getByTestId('fb-answer')).toHaveText('Triple-rocker; at θ2 = 90°: θ3 = 2.049°, θ4 = 115.4°, μ = 113.4°.');
  await expect(page.getByTestId('fb-line').nth(0)).toHaveText('Shortest + longest = 60 + 120 = 180; other two = 70 + 90 = 160. s + l > p + q: non-Grashof, so no link turns fully');
  await both(page, '/lab/fourbar triple-rocker', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('fb-d').fill('500');
  await expect(page.getByTestId('fb-error')).toContainText('The longest link must be shorter than the other three together, or the linkage cannot close. Showing the last answer that worked.');
  await expect(page.getByTestId('fb-answer')).toContainText('Triple-rocker; at θ2 = 90°');
  await page.getByTestId('fb-d').fill('120');
  await expect(page.getByTestId('fb-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=fourbar&seed=7');
  const set = practiceSet(7, 5, ['fourbar']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Four-bar linkage positions');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
