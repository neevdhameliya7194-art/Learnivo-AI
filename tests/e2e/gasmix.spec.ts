import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The gas mixtures lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Gas mixtures lab: mass and mole basis, Dalton and Amagat, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('amagat');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 718');
  await page.getByTestId('lab-ideal-gas').click();
  await expect(page).toHaveURL(/\/lab\/gasmix$/);

  await expect(page.getByTestId('gm-answer')).toHaveText('M = 22.14 kg/kmol and R = 0.3755 kJ/(kg·K) for 30 kg (1.355 kmol). At 100 kPa and 300 K it fills 33.8 m³; cp = 1.493, cv = 1.117 kJ/(kg·K), k = 1.336.');
  await expect(page.getByTestId('gm-table')).toContainText('0.748');
  await both(page, '/lab/gasmix mass', findings);

  await page.getByTestId('gm-example-1').click();
  await expect(page.getByTestId('gm-answer')).toHaveText('M = 28.85 kg/kmol and R = 0.2882 kJ/(kg·K) for 28.85 kg (1 kmol). At 101.3 kPa and 300 K it fills 24.62 m³; cp = 1.011, cv = 0.7226 kJ/(kg·K), k = 1.399.');
  await expect(page.getByTestId('gm-table')).toContainText('80.05');
  await page.getByTestId('gm-example-2').click();
  await expect(page.getByTestId('gm-answer')).toHaveText('M = 28.29 kg/kmol and R = 0.2939 kJ/(kg·K) for 28.29 kg (1 kmol). At 100 kPa and 800 K it fills 66.51 m³; cp = 1.072, cv = 0.778 kJ/(kg·K), k = 1.378.');
  await both(page, '/lab/gasmix exhaust', findings);
  await page.getByTestId('gm-example-3').click();
  await expect(page.getByTestId('gm-answer')).toHaveText('M = 6.708 kg/kmol and R = 1.239 kJ/(kg·K) for 5 kg (0.7454 kmol). At 500 kPa and 350 K it fills 4.338 m³; cp = 4.664, cv = 3.425 kJ/(kg·K), k = 1.362.');

  // Mistakes keep the last answer.
  await page.getByTestId('gm-parts').fill('H2 1, Xe 4');
  await expect(page.getByTestId('gm-error')).toHaveText('"Xe" is not in the list. Use N2, O2, CO2, H2O, Ar, CO, CH4, H2, He. Showing the last answer that worked.');
  await expect(page.getByTestId('gm-answer')).toContainText('M = 6.708 kg/kmol');
  await page.getByTestId('gm-parts').fill('H2 1, CH4 4');
  await page.getByTestId('gm-basis-mole').click();
  await expect(page.getByTestId('gm-error')).toHaveCount(0);
  await expect(page.getByTestId('gm-answer')).toHaveText('M = 13.24 kg/kmol and R = 0.6281 kJ/(kg·K) for 66.19 kg (5 kmol). At 500 kPa and 350 K it fills 29.1 m³; cp = 2.621, cv = 1.993 kJ/(kg·K), k = 1.315.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=gasmix&seed=7');
  const set = practiceSet(7, 5, ['gasmix']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Ideal-gas mixtures');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
