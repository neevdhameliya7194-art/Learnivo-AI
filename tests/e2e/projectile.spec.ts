import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The projectile lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('projectile lab: level ground, a cliff, a tower, straight up, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('projectile');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 127');
  await page.getByTestId('lab-projectile').click();
  await expect(page).toHaveURL(/\/lab\/projectile$/);

  await expect(page.getByTestId('proj-answer')).toHaveText('Range 34.641 m in 2 s, greatest height 5 m');
  await expect(page.getByTestId('proj-line-ux')).toHaveText('Horizontal velocity: ux = u cos θ = 20 × cos 30° = 17.321 m/s (it never changes)');
  await expect(page.getByTestId('proj-line-uy')).toHaveText('Initial vertical velocity: uy = u sin θ = 20 × sin 30° = 10 m/s');
  await expect(page.getByTestId('proj-line-tpeak')).toHaveText('Time to the highest point: t = uy/g = 10/10 = 1 s');
  await expect(page.getByTestId('proj-line-hmax')).toHaveText('Greatest height: H = uy²/(2g) = 10²/(2 × 10) = 5 m');
  await expect(page.getByTestId('proj-line-time')).toHaveText('Time of flight: T = 2uy/g = 2 × 10/10 = 2 s');
  await expect(page.getByTestId('proj-line-range')).toHaveText('Range: R = ux × T = 17.321 × 2 = 34.641 m');
  await expect(page.getByTestId('proj-line-impact')).toHaveText('It lands with vertical velocity uy − gT = −10 m/s, so its speed is √(17.321² + 10²) = 20 m/s, at 30° below the horizontal');
  await expect(page.getByTestId('proj-line-best')).toHaveText('On level ground R = u² sin 2θ/g = 20² × sin 60°/10 = 34.641 m. The greatest range for this speed is u²/g = 40 m, at 45°; 60° gives the same range as 30°.');
  await expect(page.getByTestId('proj-table')).toContainText('13.856');
  await both(page, '/lab/projectile level ground', findings);

  await page.getByTestId('proj-example-1').click();
  await expect(page.getByTestId('proj-answer')).toHaveText('Range 45 m in 3 s, greatest height 45 m');
  await expect(page.getByTestId('proj-line-hmax')).toHaveText('It is not thrown upwards, so the greatest height is the launch height, 45 m.');
  await expect(page.getByTestId('proj-line-time')).toHaveText('Time of flight: solve h + uy·t − ½g·t² = 0, so T = (uy + √(uy² + 2gh))/g = (0 + √(0 + 900))/10 = 3 s');
  await expect(page.getByTestId('proj-line-tpeak')).toHaveCount(0);
  await expect(page.getByTestId('proj-line-best')).toHaveCount(0);

  await page.getByTestId('proj-example-2').click();
  await expect(page.getByTestId('proj-answer')).toHaveText('Range 51.962 m in 3 s, greatest height 20 m');
  await expect(page.getByTestId('proj-line-hmax')).toHaveText('Greatest height: H = h + uy²/(2g) = 15 + 10²/(2 × 10) = 20 m above the ground');
  await expect(page.getByTestId('proj-line-impact')).toContainText('= 26.458 m/s, at 49.107° below the horizontal');
  await both(page, '/lab/projectile tower', findings);

  await page.getByTestId('proj-example-3').click();
  await expect(page.getByTestId('proj-answer')).toHaveText('Range 63.71 m in 3.604 s, greatest height 15.928 m');
  await expect(page.getByTestId('proj-line-best')).toContainText('The greatest range for this speed is u²/g = 63.71 m, at 45°, which is this angle.');
  await page.getByTestId('proj-example-4').click();
  await expect(page.getByTestId('proj-answer')).toHaveText('Range 0 m in 6 s, greatest height 45 m');
  await expect(page.getByTestId('proj-line-impact')).toContainText('= 30 m/s, straight down');
  await expect(page.getByTestId('proj-line-best')).toContainText('thrown straight up, it comes back to where it started.');

  // Mistakes keep the last answer.
  await page.getByTestId('proj-angle').fill('120');
  await expect(page.getByTestId('proj-error')).toContainText('Type the launch angle in degrees, from −90 (straight down) to 90 (straight up), like 30.');
  await expect(page.getByTestId('proj-answer')).toHaveText('Range 0 m in 6 s, greatest height 45 m');
  await page.getByTestId('proj-angle').fill('0');
  await expect(page.getByTestId('proj-error')).toContainText('From ground level the body must be thrown upwards');
  await page.getByTestId('proj-height').fill('20');
  await page.getByTestId('proj-angle').fill('-30');
  await page.getByTestId('proj-speed').fill('10');
  await expect(page.getByTestId('proj-error')).toHaveCount(0);
  await expect(page.getByTestId('proj-answer')).toHaveText('Range 13.523 m in 1.5616 s, greatest height 20 m');
  await page.getByTestId('proj-g').fill('0');
  await expect(page.getByTestId('proj-error')).toContainText('Type g in m/s² as a positive number, like 9.81.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=projectile&seed=7');
  const set = practiceSet(7, 5, ['projectile']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Projectile motion');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
