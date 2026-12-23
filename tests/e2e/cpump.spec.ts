import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The centrifugal pump lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Centrifugal pump lab: velocity triangle, heads, starting speed, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('impeller');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 587');
  await page.getByTestId('lab-centrifugal').click();
  await expect(page).toHaveURL(/\/lab\/cpump$/);

  await expect(page.getByTestId('cp-answer')).toHaveText('Vw2 = 28.3 m/s, Euler head 87.61 m, manometric efficiency 68.48%, shaft power 27.17 kW.');
  await expect(page.getByTestId('cp-line').nth(2)).toHaveText('Backward-curved vanes at φ = 30°: whirl velocity Vw2 = u2 − Vf2/tan φ = 30.37 − 1.194/0.5774 = 28.3 m/s');
  await expect(page.getByTestId('cp-line').nth(7)).toHaveText('Least starting speed: (u2² − u1²)/2g = Hm gives N = (60/π)√(2gHm/(D2² − D1²)) = 1892 rpm, above the running speed: at 1450 rpm the centrifugal head is only 35.25 m, so the pump will not start delivering against 60 m');
  await both(page, '/lab/cpump backward vanes', findings);

  await page.getByTestId('cp-example-1').click();
  await expect(page.getByTestId('cp-answer')).toHaveText('Vw2 = 22.78 m/s, Euler head 52.88 m, manometric efficiency 75.64%, shaft power 14.01 kW.');
  await expect(page.getByTestId('cp-line').nth(2)).toHaveText('Radial vanes (φ = 90°): the whirl velocity Vw2 = u2 = 22.78 m/s');

  await page.getByTestId('cp-example-2').click();
  await expect(page.getByTestId('cp-answer')).toHaveText('Vw2 = 25.89 m/s, Euler head 79.6 m, manometric efficiency 50.25%, shaft power 130.8 kW.');
  await expect(page.getByTestId('cp-line').nth(7)).toHaveText('Least starting speed: (u2² − u1²)/2g = Hm gives N = (60/π)√(2gHm/(D2² − D1²)) = 921 rpm, below the running speed: at 960 rpm the centrifugal head 43.46 m can lift the water at start');
  await expect(page.getByTestId('cp-line').nth(8)).toHaveText('Specific speed Ns = N√Q/Hm^(3/4) = 960 × √0.15/40^0.75 = 23.38 (slow, radial-flow impeller)');
  await both(page, '/lab/cpump large pump', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('cp-hm').fill('100');
  await expect(page.getByTestId('cp-error')).toContainText("The manometric head is more than Euler's head Vw2·u2/g = 79.6 m, which no pump can give.");
  await expect(page.getByTestId('cp-answer')).toHaveText('Vw2 = 25.89 m/s, Euler head 79.6 m, manometric efficiency 50.25%, shaft power 130.8 kW.');
  await page.getByTestId('cp-hm').fill('40');
  await page.getByTestId('cp-eta0').fill('60');
  await expect(page.getByTestId('cp-error')).toContainText('The overall efficiency cannot be more than the manometric efficiency (50.25%).');
  await page.getByTestId('cp-eta0').fill('30');
  await expect(page.getByTestId('cp-error')).toHaveCount(0);
  await expect(page.getByTestId('cp-answer')).toHaveText('Vw2 = 25.89 m/s, Euler head 79.6 m, manometric efficiency 50.25%, shaft power 196.2 kW.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=cpump&seed=7');
  const set = practiceSet(7, 5, ['cpump']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Centrifugal pumps');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
