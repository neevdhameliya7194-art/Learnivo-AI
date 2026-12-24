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

test('Collision lab: velocities after an impact, energy lost, impulse, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('restitution');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 699');
  await page.getByTestId('lab-collision').click();
  await expect(page).toHaveURL(/\/lab\/restitution$/);

  await expect(page.getByTestId('rs-answer')).toHaveText('After the impact body 1: at rest; body 2: 3 m/s to the right. 18 J of 36 J kinetic energy are lost, 50%.');
  await expect(page.getByTestId('lab-note')).toHaveText('Before: they come closer at 6 − 0 = 6 m/s. Momentum: 12 kg·m/s.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Pressed together most: for a moment both have the same velocity, 12 ÷ 6 = 2 m/s. The impulse so far is 8 N·s.');
  await expect(page.getByTestId('rs-impulse')).toHaveText('Impulse on each body: 12 N·s, in opposite directions.');
  await both(page, '/lab/restitution half springy', findings);

  await page.getByTestId('rs-example-1').click();
  await expect(page.getByTestId('rs-answer')).toHaveText('After the impact body 1: 2.8 m/s to the left; body 2: 4.2 m/s to the right. 30.6 J of 60 J kinetic energy are lost, 51%.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('After: they part at e × 10 = 7 m/s. Springing back adds 8.4 N·s, so the whole impulse is 20.4 N·s.');
  await both(page, '/lab/restitution head-on', findings);
  await page.getByTestId('rs-example-3').click();
  await expect(page.getByTestId('rs-answer')).toHaveText('After the impact both move together: 1.5 m/s to the right. 37500 J of 93750 J kinetic energy are lost, 40%.');

  // Mistakes keep the last answer.
  await page.getByTestId('rs-u2').fill('5');
  await expect(page.getByTestId('rs-error')).toHaveText('Body 1 is on the left, so it only catches body 2 if u1 is larger than u2. Showing the last answer that worked.');
  await expect(page.getByTestId('rs-answer')).toContainText('1.5 m/s to the right');
  await page.getByTestId('rs-u2').fill('3');
  await page.getByTestId('rs-u1').fill('5.5');
  await expect(page.getByTestId('rs-error')).toHaveCount(0);
  await expect(page.getByTestId('rs-answer')).toContainText('both move together: 4 m/s to the right.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=restitution&seed=7');
  const set = practiceSet(7, 5, ['restitution']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Collision and restitution');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
