import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The MOSFET lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('MOSFET lab: regions, Q-point, small-signal gain, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('mosfet');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 421');
  await page.getByTestId('lab-mosfet').click();
  await expect(page).toHaveURL(/\/lab\/mosfet$/);

  await expect(page.getByTestId('mos-region')).toHaveText('Saturation (active)');
  await expect(page.getByTestId('mos-answer')).toHaveText('Saturation: ID = 1 mA and VDS = 6 V, which is at least VGS − Vt = 1 V. gm = 2 mS and the gain is −8.');
  await expect(page.getByTestId('mos-small')).toHaveText('gm = 2ID/Vov = 2 × 1/1 = 2 mS. λ = 0, so ro is infinite and the gain is −gm·RD = −8.');
  await both(page, '/lab/mosfet saturation', findings);

  await page.getByTestId('mos-example-1').click();
  await expect(page.getByTestId('mos-region')).toHaveText('Triode (ohmic)');
  await expect(page.getByTestId('mos-answer')).toHaveText('Triode: ID = 2.393 mA and VDS = 0.4295 V, below VGS − Vt = 3 V, so the MOSFET acts as a 0.1795 kΩ resistor (a closed switch), not an amplifier.');
  await expect(page.getByTestId('mos-why')).toHaveText('Assuming saturation would need VDS ≥ 3 V, but the drop across RD leaves only 0.4295 V.');
  await expect(page.getByTestId('mos-small')).toHaveCount(0);

  await page.getByTestId('mos-example-2').click();
  await expect(page.getByTestId('mos-answer')).toHaveText('Cutoff: VGS = 0.8 V is not above Vt = 1 V, so ID = 0 and VDS = VDD = 10 V.');

  await page.getByTestId('mos-example-3').click();
  await expect(page.getByTestId('mos-answer')).toHaveText('Saturation: ID = 2.477 mA and VDS = 5.046 V, which is at least VGS − Vt = 1.5 V. gm = 3.303 mS and the gain is −6.01.');
  await expect(page.getByTestId('mos-small')).toHaveText('gm = 2ID/Vov = 2 × 2.477/1.5 = 3.303 mS. ro = 1/(λID) = 20.19 kΩ, so the load is RD ∥ ro = 1.82 kΩ and the gain is −gm(RD ∥ ro) = −6.01.');
  await both(page, '/lab/mosfet with lambda', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('mos-example-0').click();
  await page.getByTestId('mos-k').fill('');
  await expect(page.getByTestId('mos-error')).toHaveText('k = μnCox·W/L is a number above 0 and up to 100 mA/V². Showing the last answer that worked.');
  await expect(page.getByTestId('mos-answer')).toContainText('ID = 1 mA and VDS = 6 V');
  await page.getByTestId('mos-k').fill('2');
  await page.getByTestId('mos-vgs').fill('3');
  await expect(page.getByTestId('mos-error')).toHaveCount(0);
  await expect(page.getByTestId('mos-answer')).toHaveText('Triode: ID = 2.324 mA and VDS = 0.7053 V, below VGS − Vt = 2 V, so the MOSFET acts as a 0.3035 kΩ resistor (a closed switch), not an amplifier.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=mosfet&seed=7');
  const set = practiceSet(7, 5, ['mosfet']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('MOSFET operating point');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
