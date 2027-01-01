import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The reciprocating pump lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Reciprocating pump lab: discharge, slip, separation, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('indicator');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 831');
  await page.getByTestId('lab-reciprocating').click();
  await expect(page).toHaveURL(/\/lab\/recippump$/);

  await expect(page.getByTestId('rp-answer')).toHaveText('Theoretical discharge 5.236 L/s at 1.2 kW. No separation: the limit is 29.91 rev/min.');
  await expect(page.getByTestId('rp-steps')).toContainText('Measured 5 L/s: Cd = 0.9549 and slip = 4.507%.');
  await both(page, '/lab/recippump safe', findings);
  await page.getByTestId('rp-example-1').click();
  await expect(page.getByTestId('rp-answer')).toContainText('The water separates in the suction stroke: the limit is 29.91 rev/min.');
  await both(page, '/lab/recippump separation', findings);
  await page.getByTestId('rp-example-2').click();
  await expect(page.getByTestId('rp-steps')).toContainText('Theoretical discharge Q = 2ALN/60 = 7.069 L/s.');
  await page.getByTestId('rp-example-3').click();
  await expect(page.getByTestId('rp-steps')).toContainText('of the way through the suction stroke');

  // Mistakes keep the last answer.
  await page.getByTestId('rp-bore').fill('5');
  await expect(page.getByTestId('rp-error')).toContainText('Piston diameter in mm must be a number from 10 to 1000. Showing the last answer that worked.');
  await expect(page.getByTestId('rp-answer')).toContainText('Theoretical discharge 1.047 L/s');
  await page.getByTestId('rp-example-0').click();
  await expect(page.getByTestId('rp-error')).toHaveCount(0);
  await page.getByTestId('rp-hs').fill('8');
  await expect(page.getByTestId('rp-answer')).toContainText('no speed is safe with this lift');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=recippump&seed=7');
  const set = practiceSet(7, 5, ['recippump']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Reciprocating pump');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
