import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The superposition lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Superposition lab: each source alone, the sum, power, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('superposition');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 556');
  await page.getByTestId('lab-superposition').click();
  await expect(page).toHaveURL(/\/lab\/superposition$/);

  await expect(page.getByTestId('sp-answer')).toHaveText('I3 = 1.333 A down through R3 (V_A = 8 V): 1 A from V1 + 0.3333 A from V2. Power in R3 10.67 W.');
  await expect(page.getByTestId('sp-steps')).toContainText('V1 alone (V2 shorted): V_A = 6 V, I1 = 3 A, I2 = −2 A, I3 = 1 A.');
  await expect(page.getByTestId('sp-steps')).toContainText('Adding the powers of each source alone would give 6.667 W, which is wrong: power is not linear.');
  await expect(page.getByTestId('sp-view')).toHaveText('All sources: V_A = 8 V, I1 = 2 A, I2 = −0.6667 A, I3 = 1.333 A.');
  await page.getByTestId('sp-view-2').click();
  await expect(page.getByTestId('sp-view')).toHaveText('V2 alone: V_A = 2 V, I1 = −1 A, I2 = 1.333 A, I3 = 0.3333 A.');
  await both(page, '/lab/superposition two batteries', findings);

  await page.getByTestId('sp-example-2').click();
  await expect(page.getByTestId('sp-answer')).toHaveText('I3 = 1.5 A down through R3 (V_A = 3 V): 2.5 A from V1 − 1.5 A from V2 + 0.5 A from Is. Power in R3 4.5 W.');
  await expect(page.getByTestId('sp-view')).toHaveText('All sources: V_A = 3 V, I1 = 4.25 A, I2 = −3.75 A, I3 = 1.5 A.');
  await page.getByTestId('sp-view-3').click();
  await expect(page.getByTestId('sp-view')).toHaveText('Is alone: V_A = 1 V, I1 = −0.25 A, I2 = −0.25 A, I3 = 0.5 A.');
  await both(page, '/lab/superposition three sources', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('sp-example-0').click();
  await page.getByTestId('sp-r3').fill('0');
  await expect(page.getByTestId('sp-error')).toContainText('R3 must be more than 0 and at most 1,000,000 Ω. Showing the last answer that worked.');
  await expect(page.getByTestId('sp-answer')).toContainText('I3 = 1.333 A');
  await page.getByTestId('sp-r3').fill('6');
  await page.getByTestId('sp-is').fill('1');
  await expect(page.getByTestId('sp-error')).toHaveCount(0);
  await expect(page.getByTestId('sp-answer')).toHaveText('I3 = 1.5 A down through R3 (V_A = 9 V): 1 A from V1 + 0.3333 A from V2 + 0.1667 A from Is. Power in R3 13.5 W.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=superposition&seed=7');
  const set = practiceSet(7, 5, ['superposition']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Superposition theorem');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
