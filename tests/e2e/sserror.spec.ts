import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The steady-state error lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('steady-state error lab: types 0, 1 and 2, an unstable loop, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('error constants');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 131');
  await page.getByTestId('lab-steady-state').click();
  await expect(page).toHaveURL(/\/lab\/sserror$/);

  await expect(page.getByTestId('ss-answer')).toHaveText('Type 1: Kp = ∞, Kv = 5, Ka = 0');
  await expect(page.getByTestId('ss-line-g')).toHaveText('Open loop: G(s) = (10)/(s² + 2s), with unity feedback');
  await expect(page.getByTestId('ss-line-kv')).toHaveText('Velocity constant: Kv = lim(s→0) s·G(s) = 10/2 = 5');
  await expect(page.getByTestId('ss-line-step')).toHaveText('Step input of size 1: e(ss) = A/(1 + Kp) = 0');
  await expect(page.getByTestId('ss-line-ramp')).toHaveText('Ramp input of slope 1: e(ss) = A/Kv = 1/5 = 0.2');
  await expect(page.getByTestId('ss-line-parabola')).toHaveText('Parabolic input At²/2 with A = 1: e(ss) = A/Ka = ∞ (the error keeps growing)');
  await expect(page.getByTestId('ss-line-stable')).toContainText('has every root in the left half-plane');
  await both(page, '/lab/sserror type 1', findings);

  await page.getByTestId('ss-example-1').click();
  await expect(page.getByTestId('ss-answer')).toHaveText('Type 0: Kp = 2, Kv = 0, Ka = 0');
  await expect(page.getByTestId('ss-line-step')).toHaveText('Step input of size 1: e(ss) = A/(1 + Kp) = 1/(1 + 2) = 0.3333');
  await page.getByTestId('ss-example-2').click();
  await expect(page.getByTestId('ss-answer')).toHaveText('Type 2: Kp = ∞, Kv = ∞, Ka = 1.667');
  await expect(page.getByTestId('ss-line-parabola')).toHaveText('Parabolic input At²/2 with A = 2: e(ss) = A/Ka = 2/1.667 = 1.2');
  await page.getByTestId('ss-example-3').click();
  await expect(page.getByTestId('ss-answer')).toHaveText('Type 1, but the closed loop is not stable');
  await expect(page.getByTestId('ss-line-stable')).toContainText('The output never settles and the errors above do not apply.');
  await both(page, '/lab/sserror unstable', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ss-den').fill('1 x');
  await expect(page.getByTestId('ss-error')).toContainText('Denominator: "x" is not a number.');
  await expect(page.getByTestId('ss-answer')).toHaveText('Type 1, but the closed loop is not stable');
  await page.getByTestId('ss-den').fill('1 6 0');
  await expect(page.getByTestId('ss-error')).toHaveCount(0);
  await expect(page.getByTestId('ss-answer')).toHaveText('Type 1: Kp = ∞, Kv = 1.667, Ka = 0');
  await page.getByTestId('ss-amplitude').fill('0');
  await expect(page.getByTestId('ss-error')).toContainText('Input size must be more than 0.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=sserror&seed=7');
  const set = practiceSet(7, 5, ['sserror']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Steady-state error');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
