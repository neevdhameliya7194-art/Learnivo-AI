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

test('DC–DC converter lab: buck, boost, buck–boost, discontinuous conduction, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('buck chopper');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 528');
  await page.getByTestId('lab-dc–dc').click();
  await expect(page).toHaveURL(/\/lab\/dcdc$/);

  await expect(page.getByTestId('dcdc-answer')).toHaveText('This buck converter turns 24 V into 12 V in continuous conduction, with 30 mV of ripple.');
  await expect(page.getByTestId('dcdc-line').nth(2)).toHaveText('Inductor current: average 2 A, from 1.4 to 2.6 A, a ripple of 1.2 A.');
  await expect(page.getByTestId('dcdc-line').nth(3)).toHaveText('Critical inductance = (1 − D)R/(2f) = 30 µH. Yours is 100 µH.');
  await both(page, '/lab/dcdc buck', findings);

  await page.getByTestId('dcdc-example-1').click();
  await expect(page.getByTestId('dcdc-answer')).toHaveText('This boost converter turns 12 V into 30 V in continuous conduction, with 68.18 mV of ripple.');
  await page.getByTestId('dcdc-example-2').click();
  await expect(page.getByTestId('dcdc-answer')).toHaveText('This buck–boost converter turns 12 V into −18 V in continuous conduction, with 68.18 mV of ripple.');
  await expect(page.getByTestId('dcdc-line').nth(5)).toHaveText('Power = 18 W: 12 V × 1.5 A in, 18 V × 1 A out. No losses are counted.');
  await page.getByTestId('dcdc-example-3').click();
  await expect(page.getByTestId('dcdc-line').nth(0)).toHaveText(
    'Discontinuous conduction: the inductor current reaches 0 and stays there for 27.13% of each period, so Vout is 16.47 V, not the 12 V that D × Vin would give.',
  );
  await both(page, '/lab/dcdc discontinuous', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('dcdc-duty').fill('100');
  await expect(page.getByTestId('dcdc-error')).toHaveText('The duty cycle must be from 1% to 95%. Showing the last answer that worked.');
  await expect(page.getByTestId('dcdc-answer')).toContainText('into 16.47 V in discontinuous conduction');
  await page.getByTestId('dcdc-duty').fill('50');
  await page.getByTestId('dcdc-kind-boost').click();
  await page.getByTestId('dcdc-l').fill('1000');
  await expect(page.getByTestId('dcdc-error')).toHaveCount(0);
  await expect(page.getByTestId('dcdc-answer')).toContainText('This boost converter turns 24 V into 48 V in continuous conduction');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=dcdc&seed=7');
  const set = practiceSet(7, 5, ['dcdc']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Buck and boost converters');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
