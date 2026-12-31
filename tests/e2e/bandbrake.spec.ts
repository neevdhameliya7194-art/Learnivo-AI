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

test('Band brake lab: force and torque, both directions, locking, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('self-locking differential');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 812');
  await page.getByTestId('lab-band').click();
  await expect(page).toHaveURL(/\/lab\/bandbrake$/);

  await expect(page.getByTestId('bb-answer')).toHaveText('For 400 N·m the hand needs 98.85 N when the drum turns clockwise, and 321.1 N when it turns anticlockwise.');
  await expect(page.getByTestId('bb-line').first()).toHaveText('Angle of contact: 270° = 4.712 rad. T1/T2 = e^(0.25 × 4.712) = 3.248.');
  await expect(page.getByTestId('bb-line').nth(2)).toHaveText('P × 750 = T2 × 125 − T1 × 0, so P = 98.85 N.');
  await page.getByTestId('bb-side-1').click();
  await expect(page.getByTestId('bb-line').nth(2)).toHaveText('P × 750 = T1 × 125 − T2 × 0, so P = 321.1 N.');
  await both(page, '/lab/bandbrake simple', findings);

  await page.getByTestId('bb-side-0').click();
  await page.getByTestId('bb-example-2').click();
  await expect(page.getByTestId('bb-answer')).toHaveText('For 400 N·m: turning clockwise the brake locks by itself, with no force. Turning anticlockwise it needs 268.7 N.');
  await expect(page.getByTestId('bb-line').nth(3)).toHaveText('Turning clockwise it locks when b is 3.248 × 50 = 162.4 mm or less. Here b = 120 mm.');
  await both(page, '/lab/bandbrake locked', findings);

  await page.getByTestId('bb-example-3').click();
  await expect(page.getByTestId('bb-answer')).toHaveText('150 N gives a torque of 752.1 N·m when the drum turns clockwise, and 107.2 N·m when it turns anticlockwise.');

  // Mistakes keep the last answer.
  await page.getByTestId('bb-a').fill('100');
  await expect(page.getByTestId('bb-error')).toHaveText('b must be larger than a. Otherwise pushing the lever down loosens the band. Showing the last answer that worked.');
  await expect(page.getByTestId('bb-answer')).toContainText('752.1 N·m');
  await page.getByTestId('bb-a').fill('20');
  await expect(page.getByTestId('bb-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=bandbrake&seed=7');
  const set = practiceSet(7, 5, ['bandbrake']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Band brake');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
