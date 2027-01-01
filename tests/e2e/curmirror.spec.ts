import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The current mirror lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Current mirror lab: base-current error, Early effect, saturation, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('current mirror');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 825');
  await page.getByTestId('lab-current').click();
  await expect(page).toHaveURL(/\/lab\/curmirror$/);

  await expect(page.getByTestId('cm-answer')).toHaveText('The reference current is 1 mA and the output is 1.023 mA at 5 V, 2.255% above the ideal 1 mA.');
  await expect(page.getByTestId('cm-step-ref')).toHaveText('1. IREF = (VCC − VBE) ÷ R = (10 − 0.7) V ÷ 9.3 kΩ = 1 mA.');
  await expect(page.getByTestId('cm-step-base')).toHaveText('2. IREF also feeds both bases: IREF ÷ (1 + 2/100) = 980.4 µA, 1.961% low.');
  await expect(page.getByTestId('cm-step-early')).toHaveText('3. Early effect: × (1 + (5 − 0.7)/100) = 1.023 mA, a change of 4.3%.');
  await expect(page.getByTestId('cm-ro')).toHaveText('Output resistance ro = VA ÷ I = 102 kΩ. The largest load to VCC that keeps Q2 active is 10.05 kΩ.');
  await both(page, '/lab/curmirror 1 mA', findings);

  await page.getByTestId('cm-example-1').click();
  await expect(page.getByTestId('cm-answer')).toHaveText('The reference current is 1 mA and the output is 1.887 mA at 0.7 V, 5.66% below the ideal 2 mA.');
  await page.getByTestId('cm-example-2').click();
  await expect(page.getByTestId('cm-step-early')).toHaveText('3. No Early voltage was given, so the current stays at 99.9 µA whatever the output voltage.');
  await both(page, '/lab/curmirror ideal', findings);

  await page.getByTestId('cm-example-3').click();
  await expect(page.getByTestId('cm-answer')).toContainText('at 0.1 V the output transistor is saturated');
  await both(page, '/lab/curmirror saturated', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('cm-vout').fill('12');
  await expect(page.getByTestId('cm-error')).toHaveText('The output voltage is a number from 0 to the supply (10 V). Showing the last answer that worked.');
  await expect(page.getByTestId('cm-answer')).toContainText('saturated');
  await page.getByTestId('cm-vout').fill('0.7');
  await expect(page.getByTestId('cm-error')).toHaveCount(0);
  await expect(page.getByTestId('cm-answer')).toHaveText('The reference current is 1 mA and the output is 980.4 µA at 0.7 V, 1.961% below the ideal 1 mA.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=curmirror&seed=7');
  const set = practiceSet(7, 5, ['curmirror']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Current mirror');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
