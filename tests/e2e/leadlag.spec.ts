import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The lead and lag compensator lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Lead and lag lab: phase lead, lag, design, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('compensator');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 468');
  await page.getByTestId('lab-lead').click();
  await expect(page).toHaveURL(/\/lab\/leadlag$/);

  // a = 0.1: asin(9/11) = 54.9° at √10 rad/s with +10 dB.
  await expect(page.getByTestId('ll-answer')).toHaveText('Lead network: up to 54.9° of phase lead at ωm = 3.162 rad/s, where the gain is +10 dB. Zero at −1, pole at −10.');
  await expect(page.getByTestId('ll-step-1')).toHaveText('1. Gc(s) = (1 + 1s)/(1 + 0.1s): zero at s = −1, pole at s = −10. The zero is nearer the origin, so this is a lead network.');
  await expect(page.getByTestId('ll-step-2')).toHaveText('2. φm = asin((1 − a)/(1 + a)) = asin(0.8182) = 54.9°, at ωm = 1/(T·√a) = 3.162 rad/s, the geometric mean of the corners 1 and 10 rad/s.');
  await expect(page.getByTestId('ll-step-3')).toHaveText('3. |Gc(jωm)| = 1/√a = 10 dB, half of the high-frequency gain 1/a = 20 dB.');
  await expect(page.getByTestId('ll-table')).toContainText('39.29');
  await both(page, '/lab/leadlag lead', findings);

  await page.getByTestId('ll-example-1').click();
  await expect(page.getByTestId('ll-answer')).toHaveText('Lag network: up to 54.9° of phase lag at ωm = 0.3162 rad/s; high frequencies are cut by 20 dB. Pole at −0.1, zero at −1.');
  await expect(page.getByTestId('ll-step-1')).toContainText('The pole is nearer the origin, so this is a lag network.');
  await both(page, '/lab/leadlag lag', findings);

  await page.getByTestId('ll-mode-design').click();
  await expect(page.getByTestId('ll-answer')).toHaveText('Lead network: up to 40° of phase lead at ωm = 5 rad/s, where the gain is +6.627 dB. Zero at −2.332, pole at −10.72.');
  await expect(page.getByTestId('ll-step-0')).toHaveText('0. Design: a = (1 − sin 40°)/(1 + sin 40°) = 0.2174, and T = 1/(ωm·√a) = 1/(5·√0.2174) = 0.4289 s.');

  // Mistakes keep the last answer.
  await page.getByTestId('ll-first').fill('80');
  await expect(page.getByTestId('ll-error')).toHaveText('The phase lead must be between 1° and 75°; for more, use two lead stages. Showing the last answer that worked.');
  await expect(page.getByTestId('ll-answer')).toContainText('up to 40° of phase lead');
  await page.getByTestId('ll-mode-analyse').click();
  await page.getByTestId('ll-second').fill('1');
  await expect(page.getByTestId('ll-error')).toContainText('a = 1 makes the network a plain wire');
  await page.getByTestId('ll-first').fill('0.2');
  await page.getByTestId('ll-second').fill('0.25');
  await expect(page.getByTestId('ll-error')).toHaveCount(0);
  await expect(page.getByTestId('ll-answer')).toHaveText('Lead network: up to 36.87° of phase lead at ωm = 10 rad/s, where the gain is +6.021 dB. Zero at −5, pole at −20.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=leadlag&seed=7');
  const set = practiceSet(7, 5, ['leadlag']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Lead and lag compensators');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
