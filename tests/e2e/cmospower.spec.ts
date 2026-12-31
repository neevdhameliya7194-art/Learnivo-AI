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

test('Chip power lab: switching and leakage, energy for a job, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('dvfs');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 807');
  await page.getByTestId('lab-chip').click();
  await expect(page).toHaveURL(/\/lab\/cmospower$/);

  await expect(page.getByTestId('cp-answer')).toHaveText('Power goes from 45.6 W to 18 W, and the energy for the job from 456 J to 270 J.');
  await expect(page.getByTestId('cp-step-1')).toHaveText('1. Dynamic power at A = αCV²f = 0.2 × 50 × 1.2² × 3 = 43.2 W. At B it is 16.2 W.');
  await expect(page.getByTestId('cp-change')).toHaveText('From A to B the power falls by 60.53%, the time rises by 50% and the energy falls by 40.79%.');
  await both(page, '/lab/cmospower lower both', findings);
  await page.getByTestId('cp-example-1').click();
  await expect(page.getByTestId('cp-change')).toHaveText('From A to B the power falls by 47.37%, the time rises by 100% and the energy rises by 5.263%. The slower clock leaves the chip leaking for longer.');
  await both(page, '/lab/cmospower slower clock', findings);
  await page.getByTestId('cp-example-2').click();
  await expect(page.getByTestId('cp-answer')).toHaveText('Power goes from 30.69 W to 56.7 W, and the energy for the job from 153.5 J to 226.8 J.');
  await both(page, '/lab/cmospower overclock', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('cp-activity').fill('2');
  await expect(page.getByTestId('cp-error')).toHaveText('The activity factor is above 0 and at most 1. Showing the last answer that worked.');
  await expect(page.getByTestId('cp-answer')).toContainText('30.69 W');
  await page.getByTestId('cp-activity').fill('0.3');
  await expect(page.getByTestId('cp-error')).toHaveCount(0);
  await expect(page.getByTestId('cp-step-1')).toContainText('= 58.08 W.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=cmospower&seed=7');
  const set = practiceSet(7, 5, ['cmospower']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('CMOS power and voltage scaling');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
