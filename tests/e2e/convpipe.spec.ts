import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The forced convection lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('forced convection lab: Dittus–Boelter heating and cooling, laminar flow, warnings, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('dittus');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 476');
  await page.getByTestId('lab-forced').click();
  await expect(page).toHaveURL(/\/lab\/convpipe$/);

  await expect(page.getByTestId('cv-answer')).toHaveText('Re = 28010 (turbulent), Nu = 171.6 and h = 4166 W/m²·K; the fluid leaves at 57.02 °C, gaining 75730 W.');
  await expect(page.getByTestId('cv-steps')).toContainText('Dittus–Boelter, fluid heated so n = 0.4: Nu = 0.023 × 28010^0.8 × 6.129^0.4 = 171.6.');
  await expect(page.getByTestId('cv-steps')).toContainText('Q = ṁ cp (To − Ti) = 75730 W, the same as h·A·ΔT_lm with ΔT_lm = 38.57 K.');
  await expect(page.getByTestId('cv-warnings')).toHaveCount(0);
  await both(page, '/lab/convpipe water', findings);

  await page.getByTestId('cv-example-1').click();
  await expect(page.getByTestId('cv-answer')).toHaveText('Re = 17360 (turbulent), Nu = 50.98 and h = 31.91 W/m²·K; the fluid leaves at 44.69 °C, losing 829.3 W.');
  await expect(page.getByTestId('cv-steps')).toContainText('Dittus–Boelter, fluid cooled so n = 0.3');

  await page.getByTestId('cv-example-2').click();
  await expect(page.getByTestId('cv-answer')).toHaveText('Re = 22 (laminar), Nu = 3.66 and h = 53.07 W/m²·K; the fluid leaves at 51.86 °C, gaining 2092 W.');
  await expect(page.getByTestId('cv-warnings')).toHaveText('The thermal entry length (about 0.05 Re Pr D = 28.83 m) is longer than the tube, so the true average h is higher than 3.66 k/D.');
  await both(page, '/lab/convpipe laminar', findings);

  await page.getByTestId('cv-example-3').click();
  await expect(page.getByTestId('cv-answer')).toHaveText('Re = 4481 (transition), Nu = 39.61 and h = 1202 W/m²·K; the fluid leaves at 65.82 °C, gaining 12000 W.');
  await expect(page.getByTestId('cv-warnings')).toContainText('is in the transition range (2300 to 10 000)');

  // Mistakes keep the last answer.
  await page.getByTestId('cv-example-0').click();
  await page.getByTestId('cv-ts').fill('20');
  await expect(page.getByTestId('cv-error')).toHaveText('The wall and inlet temperatures are equal, so no heat flows. Make them differ. Showing the last answer that worked.');
  await expect(page.getByTestId('cv-answer')).toContainText('h = 4166 W/m²·K');
  await page.getByTestId('cv-ts').fill('80');
  await page.getByTestId('cv-v').fill('2');
  await expect(page.getByTestId('cv-error')).toHaveCount(0);
  await expect(page.getByTestId('cv-answer')).toHaveText('Re = 56010 (turbulent), Nu = 298.7 and h = 7254 W/m²·K; the fluid leaves at 53.98 °C, gaining 139000 W.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=convpipe&seed=7');
  const set = practiceSet(7, 5, ['convpipe']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Forced convection in a pipe');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
