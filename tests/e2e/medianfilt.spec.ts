import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Median filter lab: spike, edge, wide burst, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('spikes median');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 817');
  await page.getByTestId('lab-median').click();
  await expect(page).toHaveURL(/\/lab\/medianfilt$/);

  await expect(page.getByTestId('mdf-answer')).toHaveText('The median turns the 60 at sample 4 into 12; the average leaves 27.67 there. The median changes 8 of 12 samples, the average 10.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Sample 3: the window holds 12, 11, 60. Sorted: 11, 12, 60. The middle one is 12; the average is 27.67.');
  await auditBoth(page, '/lab/medianfilt spike', findings);

  await page.getByTestId('mdf-example-1').click();
  await expect(page.getByTestId('mdf-answer')).toHaveText('The median filter changes nothing here. The average changes 4 of 10 samples.');
  await expect(page.getByTestId('mdf-burst')).toContainText('up to 2 wrong samples');

  await page.getByTestId('mdf-example-2').click();
  await expect(page.getByTestId('mdf-answer')).toContainText('The median turns the 75 at sample 5 into 70');
  await page.getByTestId('mdf-window-5').click();
  await expect(page.getByTestId('mdf-answer')).toContainText('The median turns the 75 at sample 5 into 20');
  await auditBoth(page, '/lab/medianfilt burst', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('mdf-x').fill('1 2 x 4 5');
  await expect(page.getByTestId('mdf-error')).toHaveText('"x" is not a sample. Use numbers from −999 to 999. Showing the last answer that worked.');
  await expect(page.getByTestId('mdf-answer')).toContainText('into 20');
  await page.getByTestId('mdf-x').fill('5 5 5 -40 5 5 5');
  await expect(page.getByTestId('mdf-error')).toHaveCount(0);
  await expect(page.getByTestId('mdf-answer')).toContainText('The median turns the −40 at sample 3 into 5; the average leaves −4 there.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=medianfilt&seed=7');
  const set = practiceSet(7, 5, ['medianfilt']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Median filter');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
