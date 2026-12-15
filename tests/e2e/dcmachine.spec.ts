import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The DC machine lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('DC machine lab: motor speed, generator voltage, windings, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('back emf');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 302');
  await page.getByTestId('lab-back').click();
  await expect(page).toHaveURL(/\/lab\/dcmachine$/);

  await expect(page.getByTestId('dcm-answer')).toHaveText('Back EMF Eb = V − Ia·Ra = 230 − 20 = 210 V, so with a lap winding, A = 4 the speed is N = 60·A·Eb/(P·φ·Z) = 1050 rpm and the torque is 76.39 N·m (8400 W converted).');
  await expect(page.getByTestId('dcm-table')).toContainText('800 W');
  await expect(page.getByTestId('dcm-table')).toContainText('9200 W');
  await expect(page.getByTestId('dcm-table')).toContainText('91.3 %');
  await both(page, '/lab/dcmachine motor', findings);

  await page.getByTestId('dcm-example-1').click();
  await expect(page.getByTestId('dcm-answer')).toHaveText('Generated EMF E = P·φ·Z·N/(60·A) = 250 V with a wave winding, A = 2, so the terminal voltage is V = E − Ia·Ra = 240 V and driving it takes 198.9 N·m (12500 W converted).');
  await expect(page.getByTestId('dcm-table')).toContainText('96 %');
  await both(page, '/lab/dcmachine generator', findings);
  await page.getByTestId('dcm-example-2').click();
  await expect(page.getByTestId('dcm-answer')).toHaveText('Back EMF Eb = V − Ia·Ra = 220 − 20 = 200 V, so with a wave winding, A = 2 the speed is N = 60·A·Eb/(P·φ·Z) = 444.4 rpm and the torque is 343.8 N·m (16000 W converted).');

  // Mistakes keep the last answer.
  await page.getByTestId('dcm-ra').fill('3');
  await expect(page.getByTestId('dcm-error')).toContainText('The armature drop Ia·Ra = 240 V is not less than the supply 220 V, so there is no back EMF and the motor would not turn. Lower Ia or Ra.');
  await expect(page.getByTestId('dcm-answer')).toContainText('444.4 rpm');

  // The first example run as a generator at 1000 rpm.
  await page.getByTestId('dcm-example-0').click();
  await page.getByTestId('dcm-mode-generator').click();
  await expect(page.getByTestId('dcm-error')).toHaveCount(0);
  await expect(page.getByTestId('dcm-answer')).toHaveText('Generated EMF E = P·φ·Z·N/(60·A) = 200 V with a lap winding, A = 4, so the terminal voltage is V = E − Ia·Ra = 180 V and driving it takes 76.39 N·m (8000 W converted).');
  await page.getByTestId('dcm-mode-motor').click();
  await page.getByTestId('dcm-volts').fill('250');
  await expect(page.getByTestId('dcm-answer')).toContainText('= 1150 rpm');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=dcmachine&seed=7');
  const set = practiceSet(7, 5, ['dcmachine']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('DC motor and generator EMF');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
