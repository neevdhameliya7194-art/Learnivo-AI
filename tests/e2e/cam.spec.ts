import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The cams and followers lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Cams and followers lab: motion laws, peaks, turning the cam, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('cycloidal');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 561');
  await page.getByTestId('lab-cams').click();
  await expect(page).toHaveURL(/\/lab\/cam$/);

  await expect(page.getByTestId('cm-answer')).toHaveText('At θ = 60° (rise) the follower is lifted 20 mm of 40 mm, moving at 0.9425 m/s.');
  await expect(page.getByTestId('cm-line').nth(0)).toHaveText('ω = 2πN ÷ 60 = 2π × 300 ÷ 60 = 31.42 rad/s');
  await expect(page.getByTestId('cm-line').nth(2)).toHaveText('Rise (β = 120° = 2.094 rad): largest speed = πhω ÷ 2β = 0.9425 m/s; largest acceleration π²hω² ÷ 2β² = 44.41 m/s²');
  await expect(page.getByTestId('cm-line').nth(3)).toHaveText('Return (β = 90° = 1.571 rad): largest speed = πhω ÷ 2β = 1.257 m/s; largest acceleration π²hω² ÷ 2β² = 78.96 m/s²');
  await both(page, '/lab/cam shm', findings);

  await page.getByTestId('cm-forward').click();
  await expect(page.getByTestId('cm-answer')).toHaveText('At θ = 75° (rise) the follower is lifted 27.65 mm of 40 mm, moving at 0.8707 m/s.');
  await expect(page.getByTestId('cm-line').nth(4)).toHaveText('At θ = 75° the follower is in the rise: s = 27.65 mm, v = 0.8707 m/s, a = −17 m/s²');
  await page.getByTestId('cm-back').click();
  await page.getByTestId('cm-return-cycloidal').click();
  await expect(page.getByTestId('cm-line').nth(3)).toHaveText('Return (β = 90° = 1.571 rad): largest speed = 2hω ÷ β = 1.6 m/s; largest acceleration 2πhω² ÷ β² = 100.5 m/s²');

  await page.getByTestId('cm-example-1').click();
  await expect(page.getByTestId('cm-answer')).toHaveText('At θ = 75° (rise) the follower is lifted 15 mm of 30 mm, moving at 0.48 m/s.');
  await expect(page.getByTestId('cm-line').nth(2)).toHaveText('Rise (β = 150° = 2.618 rad): largest speed = 2hω ÷ β = 0.48 m/s; largest acceleration 2πhω² ÷ β² = 12.06 m/s²');
  await page.getByTestId('cm-example-3').click();
  await expect(page.getByTestId('cm-answer')).toHaveText('At θ = 200° (return) the follower is lifted 16.67 mm of 20 mm, moving at −0.1 m/s.');
  await expect(page.getByTestId('cm-line').nth(2)).toHaveText('Rise (β = 120° = 2.094 rad): largest speed = hω ÷ β = 0.1 m/s; largest acceleration in theory infinite at the start and end (the speed jumps)');
  await both(page, '/lab/cam uniform velocity', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('cm-rise').fill('300');
  await expect(page.getByTestId('cm-error')).toHaveText('Rise + dwell + return is 480°, more than one turn (360°). Showing the last answer that worked.');
  await expect(page.getByTestId('cm-answer')).toHaveText('At θ = 200° (return) the follower is lifted 16.67 mm of 20 mm, moving at −0.1 m/s.');
  await page.getByTestId('cm-rise').fill('120');
  await expect(page.getByTestId('cm-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=cam&seed=7');
  const set = practiceSet(7, 5, ['cam']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Cam follower motion');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
