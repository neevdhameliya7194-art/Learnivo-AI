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

test('Job sequencing lab: greedy slots step by step, dropped jobs, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('unit-time');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 584');
  await page.getByTestId('lab-job').click();
  await expect(page).toHaveURL(/\/lab\/jobseq$/);

  await expect(page.getByTestId('jq-answer')).toHaveText('Best profit 110: do D, C, A, B in that order, and drop E, F, G.');
  await expect(page.getByTestId('lab-note')).toHaveText('A, profit 35, deadline 3. Slot 3 is free, so it goes there. Profit so far 35.');
  await both(page, '/lab/jobseq seven', findings);
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('C, profit 25, deadline 4. Slots 4, 3 are taken, so it goes in slot 2. Profit so far 90.');
  await both(page, '/lab/jobseq taken slots', findings);

  await page.getByTestId('jq-example-1').click();
  await expect(page.getByTestId('jq-answer')).toHaveText('Best profit 127: do J4, J1 in that order, and drop J3, J2.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toContainText('so J2 cannot finish in time and is dropped.');
  await both(page, '/lab/jobseq dropped', findings);
  await page.getByTestId('jq-example-2').click();
  await expect(page.getByTestId('jq-answer')).toHaveText('Best profit 135: do P, R, Q, S in that order. Every job fits.');

  // Mistakes keep the last answer.
  await page.getByTestId('jq-jobs').fill('A 5');
  await expect(page.getByTestId('jq-error')).toHaveText('"A 5" is not a job. Write a short name, the profit and the deadline as whole numbers, like A 100 2. Showing the last answer that worked.');
  await expect(page.getByTestId('jq-answer')).toContainText('Best profit 135');
  await page.getByTestId('jq-jobs').fill('A 5 1');
  await expect(page.getByTestId('jq-answer')).toHaveText('Best profit 5: do A. Every job fits.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=jobseq&seed=7');
  const set = practiceSet(7, 5, ['jobseq']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Job sequencing');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
