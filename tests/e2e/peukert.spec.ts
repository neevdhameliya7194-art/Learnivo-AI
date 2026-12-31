import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Peukert lab: run time, parallel batteries, light load, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('inverter battery exponent');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 792');
  await page.getByTestId('lab-peukert’s').click();
  await expect(page).toHaveURL(/\/lab\/peukert$/);

  await expect(page.getByTestId('pk-answer')).toHaveText('The load runs for about 2 h 3 min. Dividing Ah by A would say 3 h.');
  await expect(page.getByTestId('pk-each')).toHaveText('Each battery supplies 50 ÷ 1 = 50 A. Its label holds at 150 ÷ 20 = 7.5 A.');
  await expect(page.getByTestId('pk-charge')).toHaveText('Charge delivered: 50 × 2.053 = 102.6 Ah, 68.43% of the 150 Ah on the label.');
  await both(page, '/lab/peukert inverter', findings);
  await page.getByTestId('pk-example-1').click();
  await expect(page.getByTestId('pk-answer')).toHaveText('The load runs for about 4 h 43 min. Dividing Ah by A would say 6 h.');
  await page.getByTestId('pk-example-2').click();
  await expect(page.getByTestId('pk-answer')).toHaveText('The load runs for about 1 h 47 min. Dividing Ah by A would say 2 h.');
  // Mistakes keep the last answer.
  await page.getByTestId('pk-k').fill('2');
  await expect(page.getByTestId('pk-error')).toHaveText('Peukert’s exponent is from 1 to 1.6. Showing the last answer that worked.');
  await expect(page.getByTestId('pk-answer')).toContainText('1 h 47 min');
  await page.getByTestId('pk-k').fill('1.2');
  await expect(page.getByTestId('pk-error')).toHaveCount(0);
  await page.getByTestId('pk-current').fill('2');
  await expect(page.getByTestId('pk-gentle')).toContainText('lighter than the rated one');
  await both(page, '/lab/peukert light load', findings);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=peukert&seed=7');
  const set = practiceSet(7, 5, ['peukert']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Peukert’s law for batteries');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
