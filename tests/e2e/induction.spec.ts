import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The induction motor lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Induction motor lab: slip, torque curve, maximum torque, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('induction');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 471');
  await page.getByTestId('lab-induction').click();
  await expect(page).toHaveURL(/\/lab\/induction$/);

  await expect(page.getByTestId('im-answer')).toHaveText('Ns = 1000 rpm and s = 0.04, so the rotor current alternates at 2 Hz. Torque 39.67 N·m = 0.3846 × T_max; the maximum 103.1 N·m comes at 800 rpm (s_m = R2/X2 = 0.2).');
  await expect(page.getByTestId('im-table')).toContainText('23.53 A');
  await expect(page.getByTestId('im-table')).toContainText('117.7 A');
  await expect(page.getByTestId('im-power')).toHaveText('Power flow: rotor input (air gap) 4154 W = rotor copper loss 166.2 W (s × input) + mechanical power 3988 W ((1 − s) × input).');
  await both(page, '/lab/induction running', findings);

  await page.getByTestId('im-example-1').click();
  await expect(page.getByTestId('im-answer')).toHaveText('Ns = 1500 rpm and s = 0.04, so the rotor current alternates at 2 Hz. Torque 159.2 N·m = 1 × T_max; the maximum 159.2 N·m comes at 1440 rpm (s_m = R2/X2 = 0.04).');
  await page.getByTestId('im-example-2').click();
  await expect(page.getByTestId('im-answer')).toHaveText('Ns = 1500 rpm and s = 0.2, so the rotor current alternates at 10 Hz. Torque 61.94 N·m = 0.3243 × T_max; the peak 191 N·m would need s_m = R2/X2 = 1.2, beyond standstill, so the largest motoring torque is the starting torque 187.9 N·m.');
  await both(page, '/lab/induction high rotor resistance', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('im-rpm').fill('1500');
  await expect(page.getByTestId('im-error')).toContainText('For motor action the rotor turns slower than the synchronous speed Ns = 1500 rpm.');
  await expect(page.getByTestId('im-answer')).toContainText('s = 0.2');
  await page.getByTestId('im-example-0').click();
  await page.getByTestId('im-rpm').fill('900');
  await expect(page.getByTestId('im-error')).toHaveCount(0);
  await expect(page.getByTestId('im-answer')).toHaveText('Ns = 1000 rpm and s = 0.1, so the rotor current alternates at 5 Hz. Torque 82.51 N·m = 0.8 × T_max; the maximum 103.1 N·m comes at 800 rpm (s_m = R2/X2 = 0.2).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=induction&seed=7');
  const set = practiceSet(7, 5, ['induction']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Induction motor slip and torque');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
