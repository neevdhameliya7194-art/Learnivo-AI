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

test('Combustion lab: octane, coal by mass, flue gas, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('orsat');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 528');
  await page.getByTestId('lab-combustion').click();
  await expect(page).toHaveURL(/\/lab\/combust$/);

  await expect(page.getByTestId('cbs-answer')).toHaveText('Air–fuel ratio = 18.07 kg of air per kg of C₈H₁₈ (theoretical 15.06).');
  await expect(page.getByTestId('cbs-equation')).toHaveText('C₈H₁₈ + 15(O₂ + 3.762N₂) → 8CO₂ + 9H₂O + 2.5O₂ + 56.43N₂');
  await expect(page.getByTestId('cbs-line').nth(3)).toHaveText('Dry flue gas by volume (Orsat): CO₂ 11.95%, O₂ 3.735%, N₂ 84.31%.');
  await both(page, '/lab/combust octane', findings);

  await page.getByTestId('cbs-example-3').click();
  await expect(page.getByTestId('cbs-answer')).toHaveText('Air–fuel ratio = 14.92 kg of air per kg of fuel (theoretical 10.66).');
  await expect(page.getByTestId('cbs-equation')).toHaveCount(0);
  await expect(page.getByTestId('cbs-mass')).toContainText('and 0.06 kg ash or other matter.');
  await both(page, '/lab/combust coal', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('cbs-h').fill('30');
  await expect(page.getByTestId('cbs-error')).toHaveText('The percentages add up to 119, more than 100. Showing the last answer that worked.');
  await expect(page.getByTestId('cbs-answer')).toHaveText('Air–fuel ratio = 14.92 kg of air per kg of fuel (theoretical 10.66).');
  await page.getByTestId('cbs-mode-formula').click();
  await page.getByTestId('cbs-formula').fill('ch4');
  await page.getByTestId('cbs-excess').fill('0');
  await expect(page.getByTestId('cbs-error')).toHaveCount(0);
  await expect(page.getByTestId('cbs-answer')).toHaveText('Air–fuel ratio = 17.17 kg of air per kg of CH₄, the theoretical amount.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=combust&seed=7');
  const set = practiceSet(7, 5, ['combust']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Combustion and air–fuel ratio');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
