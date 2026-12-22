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

test('Controlled rectifier lab: firing angle, loads, inverting, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('thyristors');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 545');
  await page.getByTestId('lab-controlled').click();
  await expect(page).toHaveURL(/\/lab\/firing$/);

  await expect(page.getByTestId('fa-answer')).toHaveText('The average output is 103.5 V at α = 60°. That is 50% of the 207.1 V at α = 0, and drives 10.35 A.');
  await expect(page.getByTestId('fa-line').nth(1)).toHaveText('Vdc = 2Vm·cos α ÷ π = 2 × 325.3 × 0.5 ÷ π = 103.5 V.');
  await both(page, '/lab/firing full bridge', findings);
  await page.getByTestId('fa-load-r').click();
  await expect(page.getByTestId('fa-answer')).toContainText('The average output is 155.3 V at α = 60°.');

  await page.getByTestId('fa-example-2').click();
  await expect(page.getByTestId('fa-answer')).toHaveText('The average output is −103.5 V at α = 120°. It is negative, so the bridge works as an inverter.');
  await both(page, '/lab/firing inverting', findings);
  await page.getByTestId('fa-circuit-half').click();
  await expect(page.getByTestId('fa-answer')).toContainText('The average output is 25.88 V at α = 120°.');

  // Mistakes keep the last answer.
  await page.getByTestId('fa-load-l').click();
  await expect(page.getByTestId('fa-error')).toContainText('worked out for a resistor only.');
  await page.getByTestId('fa-load-r').click();
  await page.getByTestId('fa-alpha').fill('180');
  await expect(page.getByTestId('fa-error')).toHaveText('The firing angle must be 0° or more and below 180°. Showing the last answer that worked.');
  await expect(page.getByTestId('fa-answer')).toContainText('25.88 V');
  await page.getByTestId('fa-alpha').fill('0');
  await expect(page.getByTestId('fa-error')).toHaveCount(0);
  await expect(page.getByTestId('fa-answer')).toContainText('The average output is 103.5 V at α = 0°. That is 100%');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=firing&seed=7');
  const set = practiceSet(7, 5, ['firing']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Phase-controlled rectifiers');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
