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

test('Synchronous motor lab: V-curve, power factor, phasors, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('v-curves');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 795');
  await page.getByTestId('lab-synchronous').click();
  await expect(page).toHaveURL(/\/lab\/syncmotor$/);

  await expect(page.getByTestId('sy-answer')).toHaveText('The motor draws 33.11 A at power factor 0.8719 leading. Over-excited, it gives 11.23 kVAr to the line.');
  await expect(page.getByTestId('sy-line').nth(4)).toHaveText('E lags V by the load angle δ = 21.32°.');
  await expect(page.getByTestId('sy-line').nth(6)).toHaveText('Below 200 V between lines the motor falls out of step.');
  await both(page, '/lab/syncmotor over-excited', findings);

  await page.getByTestId('sy-example-1').click();
  await expect(page.getByTestId('sy-answer')).toHaveText('The motor draws 36.1 A at power factor 0.7996 lagging. Under-excited, it takes 15.02 kVAr from the line.');
  await both(page, '/lab/syncmotor under-excited', findings);
  await page.getByTestId('sy-example-2').click();
  await expect(page.getByTestId('sy-answer')).toHaveText('The motor draws 85.31 A at power factor 0.8203 leading. Over-excited, it gives 557.7 kVAr to the line.');

  // Mistakes keep the last answer.
  await page.getByTestId('sy-example-0').click();
  await page.getByTestId('sy-emf').fill('150');
  await expect(page.getByTestId('sy-error')).toHaveText('With so little excitation the motor cannot hold this load and falls out of step. It needs at least 200 V. Showing the last answer that worked.');
  await expect(page.getByTestId('sy-answer')).toContainText('33.11 A');
  await page.getByTestId('sy-emf').fill('447.2136');
  await expect(page.getByTestId('sy-error')).toHaveCount(0);
  await expect(page.getByTestId('sy-answer')).toHaveText('The motor draws 28.87 A at power factor 1: the smallest current for this load.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=syncmotor&seed=7');
  const set = practiceSet(7, 5, ['syncmotor']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Synchronous motor');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
