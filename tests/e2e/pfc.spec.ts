import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The power factor correction lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Power factor correction lab: kVAR, capacitance, star and delta banks, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('kvar');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 251');
  await page.getByTestId('lab-power').click();
  await expect(page).toHaveURL(/\/lab\/pfc$/);

  await expect(page.getByTestId('pfc-answer')).toHaveText(
    'Raising the power factor from 0.7 to 0.95 at 5 kW needs 3.458 kVAR: a 208.1 µF capacitor. The line current falls from 31.06 A to 22.88 A, 26.32 % less.',
  );
  await expect(page.getByTestId('pfc-steps')).toContainText('C = Qc / (2πf V²) = 3458 / (2π × 50 × 230²) = 208.1 µF.');
  await expect(page.getByTestId('pfc-table')).toContainText('7.143');
  await both(page, '/lab/pfc single-phase', findings);

  await page.getByTestId('pfc-example-1').click();
  await expect(page.getByTestId('pfc-answer')).toHaveText(
    'Raising the power factor from 0.75 to 0.95 at 100 kW needs 55.32 kVAR: 366.9 µF per phase in delta (1101 µF in star). The line current falls from 192.5 A to 151.9 A, 21.05 % less.',
  );
  await expect(page.getByTestId('pfc-caps')).toContainText('Star, per phase');
  await both(page, '/lab/pfc three-phase', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('pfc-pf2').fill('0.7');
  await expect(page.getByTestId('pfc-error')).toContainText('The target power factor must be higher than the present one');
  await expect(page.getByTestId('pfc-answer')).toContainText('needs 55.32 kVAR');
  await page.getByTestId('pfc-phase-1').click();
  await page.getByTestId('pfc-p').fill('5');
  await page.getByTestId('pfc-pf1').fill('0.7');
  await page.getByTestId('pfc-pf2').fill('0.9');
  await page.getByTestId('pfc-v').fill('230');
  await expect(page.getByTestId('pfc-error')).toHaveCount(0);
  await expect(page.getByTestId('pfc-answer')).toHaveText(
    'Raising the power factor from 0.7 to 0.9 at 5 kW needs 2.679 kVAR: a 161.2 µF capacitor. The line current falls from 31.06 A to 24.15 A, 22.22 % less.',
  );

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=pfc&seed=7');
  const set = practiceSet(7, 5, ['pfc']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Power factor correction');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
