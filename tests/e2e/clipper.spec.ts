import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The clipper and clamper lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Clipper and clamper lab: clipping levels, shifts, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('clamper');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 517');
  await page.getByTestId('lab-diode').click();
  await expect(page).toHaveURL(/\/lab\/clipper$/);

  await expect(page.getByTestId('cl-answer')).toHaveText('vout swings from −10 V to 0.7 V (10.7 V peak to peak); a diode conducts for 47.77% of each cycle.');
  await expect(page.getByTestId('cl-step-1')).toHaveText('The top is cut while Vm·sin ωt > 0.7: from ωt = 4.014° to 176°.');
  await expect(page.getByTestId('cl-table')).toContainText('−2.841 V');
  await both(page, '/lab/clipper silicon clip', findings);

  await page.getByTestId('cl-example-2').click();
  await expect(page.getByTestId('cl-answer')).toHaveText('vout swings from −3.7 V to 5.7 V (9.4 V peak to peak); a diode conducts for 74.27% of each cycle.');
  await expect(page.getByTestId('cl-step-1')).toHaveText('Lower clipping level = V2 − Vγ = −3 − 0.7 = −3.7 V.');
  await page.getByTestId('cl-vref2').fill('7');
  await expect(page.getByTestId('cl-error')).toHaveText('The lower clipping level V2 − Vγ must be below the upper level V1 + Vγ. Showing the last answer that worked.');
  await expect(page.getByTestId('cl-answer')).toContainText('9.4 V peak to peak');

  await page.getByTestId('cl-example-3').click();
  await expect(page.getByTestId('cl-answer')).toHaveText('vout swings from −0.7 V to 19.3 V (20 V peak to peak, unchanged); the whole wave is shifted up by 9.3 V.');
  await expect(page.getByTestId('cl-table')).toContainText('Capacitor voltage');
  await both(page, '/lab/clipper positive clamper', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('cl-vm').fill('0');
  await expect(page.getByTestId('cl-error')).toHaveText('Type the peak input voltage Vm, a number from 0.1 to 100 V. Showing the last answer that worked.');
  await expect(page.getByTestId('cl-answer')).toContainText('shifted up by 9.3 V');
  await page.getByTestId('cl-vm').fill('10');
  await page.getByTestId('cl-kind-negclamp').click();
  await expect(page.getByTestId('cl-error')).toHaveCount(0);
  await expect(page.getByTestId('cl-answer')).toHaveText('vout swings from −19.3 V to 0.7 V (20 V peak to peak, unchanged); the whole wave is shifted down by 9.3 V.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=clipper&seed=7');
  const set = practiceSet(7, 5, ['clipper']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Diode clippers and clampers');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
