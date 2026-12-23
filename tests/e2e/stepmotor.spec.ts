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

test('Stepper motor lab: reluctance and hybrid motors, half and microsteps, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('microsteps');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 579');
  await page.getByTestId('lab-stepper').click();
  await expect(page).toHaveURL(/\/lab\/stepmotor$/);

  await expect(page.getByTestId('st-answer')).toHaveText('Each pulse turns the rotor 30°. 6 pulses turn it 180° clockwise at 50 rev/min.');
  await expect(page.getByTestId('lab-note')).toHaveText('Start: phase A on. The rotor stands at 0°.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Pulse 1: phase B on. The rotor stands at −30°.');
  await both(page, '/lab/stepmotor reluctance', findings);

  await page.getByTestId('st-example-1').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Pulse 1: phases A and B on. The rotor stands at −7.5°.');
  await both(page, '/lab/stepmotor half step', findings);

  await page.getByTestId('st-example-2').click();
  await expect(page.getByTestId('st-answer')).toHaveText('Each pulse turns the rotor 1.8°. 500 pulses turn it 900° anticlockwise at 120 rev/min and move the screw 20 mm.');
  await page.getByTestId('st-example-3').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Pulse 1: phases A 0.981 and B 0.195 on. The rotor stands at 0.225°.');
  await both(page, '/lab/stepmotor microsteps', findings);

  // Changing the motor picks a rotor that fits it.
  await page.getByTestId('st-kind-vr4').click();
  await expect(page.getByTestId('st-teeth')).toHaveValue('6');
  await expect(page.getByTestId('st-mode-micro')).toHaveCount(0);

  // Mistakes keep the last answer.
  await page.getByTestId('st-teeth').fill('8');
  await expect(page.getByTestId('st-error')).toHaveText('With 8 stator poles, equal steps need 6, 10, 14, 18, 22, 26 or 30 rotor teeth. Showing the last answer that worked.');
  await expect(page.getByTestId('st-answer')).toContainText('Each pulse turns the rotor 7.5°.');
  await page.getByTestId('st-teeth').fill('10');
  await expect(page.getByTestId('st-error')).toHaveCount(0);
  await expect(page.getByTestId('st-answer')).toContainText('Each pulse turns the rotor 4.5°.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=stepmotor&seed=7');
  const set = practiceSet(7, 5, ['stepmotor']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Stepper motor');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
