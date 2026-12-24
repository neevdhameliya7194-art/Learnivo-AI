import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The amplifier efficiency lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Amplifier efficiency lab: class A and class B, heat, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('push-pull');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 694');
  await page.getByTestId('lab-amplifier').click();
  await expect(page).toHaveURL(/\/lab\/ampclass$/);

  await expect(page.getByTestId('ac2-answer')).toHaveText('Class B push-pull: Pout = 9 W from Pdc = 11.46 W, so η = 78.54% (at most 78.54% at full swing). Now the two transistors dissipate 2.459 W; most, 3.648 W, at Vp = 2Vcc/π = 7.639 V.');
  await expect(page.getByTestId('ac2-table')).toContainText('0 (biased at cut-off)');
  await both(page, '/lab/ampclass class B', findings);

  await page.getByTestId('ac2-example-1').click();
  await expect(page.getByTestId('ac2-answer')).toHaveText('Class B push-pull: Pout = 2.25 W from Pdc = 5.73 W, so η = 39.27% (at most 78.54% at full swing). Now the two transistors dissipate 3.48 W; most, 3.648 W, at Vp = 2Vcc/π = 7.639 V.');
  await page.getByTestId('ac2-example-2').click();
  await expect(page.getByTestId('ac2-answer')).toHaveText('Class A, series-fed: Pout = 2.5 W from Pdc = 10 W, so η = 25% (at most 25% at full swing). Now the transistor dissipates 2.5 W; most, 5 W, with no signal.');
  await expect(page.getByTestId('ac2-table')).toContainText('0.5 A');
  await both(page, '/lab/ampclass class A', findings);
  await page.getByTestId('ac2-example-3').click();
  await expect(page.getByTestId('ac2-answer')).toHaveText('Class A, transformer-coupled: Pout = 6.25 W from Pdc = 12.5 W, so η = 50% (at most 50% at full swing). Now the transistor dissipates 6.25 W; most, 12.5 W, with no signal.');

  // Mistakes keep the last answer.
  await page.getByTestId('ac2-kind-series').click();
  await expect(page.getByTestId('ac2-error')).toHaveText('The peak output can be at most 5 V here (Vcc/2); more would clip. Showing the last answer that worked.');
  await expect(page.getByTestId('ac2-answer')).toContainText('Class A, transformer-coupled');
  await page.getByTestId('ac2-vp').fill('4');
  await expect(page.getByTestId('ac2-error')).toHaveCount(0);
  await expect(page.getByTestId('ac2-answer')).toHaveText('Class A, series-fed: Pout = 1 W from Pdc = 6.25 W, so η = 16% (at most 25% at full swing). Now the transistor dissipates 2.125 W; most, 3.125 W, with no signal.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=ampclass&seed=7');
  const set = practiceSet(7, 5, ['ampclass']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Amplifier efficiency: class A and B');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
