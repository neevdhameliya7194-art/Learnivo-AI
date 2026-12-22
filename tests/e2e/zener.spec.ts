import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Zener regulator lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Zener regulator lab: currents, drop-out, overload, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('zener');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 528');
  await page.getByTestId('lab-zener').click();
  await expect(page).toHaveURL(/\/lab\/zener$/);

  await expect(page.getByTestId('zn-answer')).toHaveText('Regulates at 10 V from 15 to 20 V: Iz goes from 15 to 40 mA, Pz up to 0.4 W.');
  await expect(page.getByTestId('zn-line').nth(1)).toHaveText('At Vin = 15 V: Is = (Vin − Vz) ÷ Rs = 25 mA, IL = Vz ÷ RL = 10 mA, Iz = Is − IL = 15 mA, Pz = Vz × Iz = 0.15 W. Iz = 15 mA lies between Iz(min) and the rating: the output is held at 10 V.');
  await expect(page.getByTestId('zn-line').nth(3)).toHaveText('For RL = 1000 Ω, Rs must lie between (Vin(max) − Vz) ÷ (Iz(max) + IL) = 166.7 Ω and (Vin(min) − Vz) ÷ (Iz(min) + IL) = 333.3 Ω; Rs = 200 Ω is inside that range');
  await expect(page.getByTestId('zn-line').nth(4)).toHaveText('With Rs = 200 Ω, the smallest load that still regulates at 15 V is RL = Vz ÷ (Is − Iz(min)) = 500 Ω');
  await expect(page.getByTestId('zn-status')).toHaveText('Regulating at 15 V');
  await both(page, '/lab/zener regulates', findings);

  await page.getByTestId('zn-example-1').click();
  await expect(page.getByTestId('zn-answer')).toHaveText('Drops out at 12 V: the output falls to 8.571 V because the Zener stops conducting.');
  await expect(page.getByTestId('zn-status')).toHaveText('Zener off at 12 V');
  await expect(page.getByTestId('zn-line').nth(3)).toHaveText('No series resistance can regulate this load over 12 to 20 V with this diode');
  await page.getByTestId('zn-example-2').click();
  await expect(page.getByTestId('zn-answer')).toHaveText('Overloads at 28 V: Pz = 0.8 W is above the 0.5 W rating.');
  await page.getByTestId('zn-at-max').click();
  await expect(page.getByTestId('zn-status')).toHaveText('Over the power rating at 28 V');
  await both(page, '/lab/zener overload', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('zn-vz').fill('30');
  await expect(page.getByTestId('zn-error')).toHaveText('The Zener voltage must be below the largest input voltage, or the diode never conducts. Showing the last answer that worked.');
  await expect(page.getByTestId('zn-answer')).toHaveText('Overloads at 28 V: Pz = 0.8 W is above the 0.5 W rating.');
  await page.getByTestId('zn-vz').fill('10');
  await page.getByTestId('zn-vinmax').fill('20');
  await page.getByTestId('zn-rl').fill('600');
  await expect(page.getByTestId('zn-error')).toHaveCount(0);
  await expect(page.getByTestId('zn-answer')).toHaveText('Regulates at 10 V from 15 to 20 V: Iz goes from 8.333 to 33.33 mA, Pz up to 0.3333 W.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=zener&seed=7');
  const set = practiceSet(7, 5, ['zener']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Zener diode regulator');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
