import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The available-energy lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Available energy lab: heat flowing downhill, the Gouy–Stodola loss, a cooling body, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('stodola');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 572');
  await page.getByTestId('lab-available').click();
  await expect(page).toHaveURL(/\/lab\/exergy$/);

  await expect(page.getByTestId('ex-answer')).toHaveText('Of 1000 kJ of heat at 500 °C, 607.9 kJ is available with surroundings at 30 °C; after flowing down to 300 °C only 471.1 kJ is, so 136.8 kJ of available energy is lost (T0 × entropy generated 0.4513 kJ/K).');
  await expect(page.getByTestId('ex-working')).toContainText('T1 = 773.15 K, T2 = 573.15 K, T0 = 303.15 K.');
  await expect(page.getByTestId('ex-working')).toContainText('Entropy generated = Q/T2 − Q/T1 = 1.745 − 1.293 = 0.4513 kJ/K; loss = T0 × S_gen = 136.8 kJ.');
  await both(page, '/lab/exergy transfer', findings);

  await page.getByTestId('ex-example-1').click();
  await expect(page.getByTestId('ex-answer')).toContainText('so 338 kJ of available energy is lost (T0 × entropy generated 1.126 kJ/K).');
  await page.getByTestId('ex-example-2').click();
  await expect(page.getByTestId('ex-answer')).toHaveText('Cooling the body from 90 °C to the surroundings at 25 °C gives out 544.3 kJ of heat, of which 51.91 kJ (9.537%) is available energy that an ideal engine could turn into work and 492.4 kJ is unavailable.');
  await expect(page.getByTestId('ex-working')).toContainText('Entropy given out = m·c·ln(T/T0) = 8.374 × ln(363.15/298.15) = 1.652 kJ/K.');
  await both(page, '/lab/exergy body', findings);
  await page.getByTestId('ex-example-3').click();
  await expect(page.getByTestId('ex-answer')).toContainText('gives out 2350 kJ of heat, of which 930.9 kJ (39.61%) is available');

  // Mistakes keep the last answer.
  await page.getByTestId('ex-m').fill('0');
  await expect(page.getByTestId('ex-error')).toHaveText('The mass m is a positive number of kg. Showing the last answer that worked.');
  await expect(page.getByTestId('ex-answer')).toContainText('of which 930.9 kJ (39.61%) is available');
  await page.getByTestId('ex-m').fill('10');
  await page.getByTestId('ex-mode-transfer').click();
  await page.getByTestId('ex-q').fill('1000');
  await page.getByTestId('ex-t2').fill('600');
  await expect(page.getByTestId('ex-error')).toHaveText('Heat flows on its own only from hot to cold, so t2 cannot be above t1. Showing the last answer that worked.');
  await page.getByTestId('ex-t2').fill('300');
  await expect(page.getByTestId('ex-error')).toHaveCount(0);
  await expect(page.getByTestId('ex-answer')).toContainText('after flowing down to 300 °C only 471.1 kJ is, so 136.8 kJ of available energy is lost');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=exergy&seed=7');
  const set = practiceSet(7, 5, ['exergy']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Available energy and irreversibility');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
