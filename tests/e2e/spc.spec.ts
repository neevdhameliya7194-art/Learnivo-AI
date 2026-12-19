import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The control chart lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Control chart lab: limits, out-of-control points, a run, capability, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('quality control');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 400');
  await page.getByTestId('lab-control').click();
  await expect(page).toHaveURL(/\/lab\/spc$/);

  await expect(page.getByTestId('spc-answer')).toHaveText('In control: every mean is within 9.807 to 10.26 and every range within 0 to 0.7131.');
  await expect(page.getByTestId('spc-cap')).toHaveText('Cp = 1.098, Cpk = 1.023: just capable (1 ≤ Cpk < 1.33).');
  await expect(page.getByTestId('spc-step-1')).toHaveText('1. Subgroup size n = 4, so A2 = 0.729, D3 = 0, D4 = 2.282 and d2 = 2.059.');
  await expect(page.getByTestId('spc-step-3')).toHaveText('3. X̄ chart: UCL = X̿ + A2·R̄ = 10.03 + 0.729 × 0.3125 = 10.26; LCL = 9.807.');
  await both(page, '/lab/spc in control', findings);

  await page.getByTestId('spc-example-1').click();
  await expect(page.getByTestId('spc-answer')).toHaveText('Out of control: subgroup 4 outside the X̄ limits.');
  await expect(page.getByTestId('spc-cap')).toHaveCount(0);
  await expect(page.getByTestId('spc-table')).toContainText('X̄ above');

  await page.getByTestId('spc-example-2').click();
  await expect(page.getByTestId('spc-answer')).toHaveText('Out of control: subgroups 8, 9 and 10 outside the X̄ limits; a run of 7 means on one side of the centre line.');
  await expect(page.getByTestId('spc-cap')).toHaveText('Cp = 1.762, Cpk = 1.72: capable (Cpk ≥ 1.33). Capability only means something once the process is in control.');
  await both(page, '/lab/spc process shift', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('spc-data').fill('1 2 3\n3 4');
  await expect(page.getByTestId('spc-error')).toContainText('Every subgroup must have the same size: subgroup 1 has 3, subgroup 2 has 2.');
  await expect(page.getByTestId('spc-answer')).toContainText('subgroups 8, 9 and 10');
  await page.getByTestId('spc-data').fill('1 2\n3 4');
  await page.getByTestId('spc-lsl').fill('');
  await page.getByTestId('spc-usl').fill('');
  await expect(page.getByTestId('spc-error')).toHaveCount(0);
  await expect(page.getByTestId('spc-answer')).toHaveText('In control: every mean is within 0.62 to 4.38 and every range within 0 to 3.267.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=spc&seed=7');
  const set = practiceSet(7, 5, ['spc']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('X̄ and R control charts');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
