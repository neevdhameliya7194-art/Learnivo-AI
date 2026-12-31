import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Form factor lab: sine, pulses, dimmer, cheap meter, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('crest dimmer');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 820');
  await page.getByTestId('lab-form').click();
  await expect(page).toHaveURL(/\/lab\/crestfac$/);

  await expect(page.getByTestId('crf-answer')).toHaveText('RMS = 229.8 V and average = 206.9 V, so the form factor is 1.111 and the crest factor is 1.414. The load gets 528.1 W.');
  await expect(page.getByTestId('crf-meter')).toContainText('That is right, because 1.111 is the form factor of this wave too.');
  await auditBoth(page, '/lab/crestfac sine', findings);

  await page.getByTestId('crf-shape-pulse').click();
  await page.getByTestId('crf-peak').fill('10');
  await expect(page.getByTestId('crf-answer')).toHaveText('RMS = 4.472 V and average = 2 V, so the form factor is 2.236 and the crest factor is 2.236. The load gets 0.2 W.');
  await expect(page.getByTestId('crf-meter')).toContainText('so it reads 50.33% too low');
  await auditBoth(page, '/lab/crestfac pulses', findings);
  await page.getByTestId('crf-shape-dimmer').click();
  await expect(page.getByTestId('crf-square')).toContainText('Mean of the square = 25 V²');
  await page.getByTestId('crf-shape-square').click();
  await expect(page.getByTestId('crf-meter')).toContainText('so it reads 11.07% too high');

  // Mistakes keep the last answer.
  await page.getByTestId('crf-peak').fill('0');
  await expect(page.getByTestId('crf-error')).toHaveText('The peak is above 0 and at most 100000 V. Showing the last answer that worked.');
  await expect(page.getByTestId('crf-answer')).toContainText('RMS = 10 V');
  await page.getByTestId('crf-peak').fill('20');
  await expect(page.getByTestId('crf-error')).toHaveCount(0);
  await expect(page.getByTestId('crf-answer')).toContainText('The load gets 4 W.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=crestfac&seed=7');
  const set = practiceSet(7, 5, ['crestfac']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Form factor and crest factor');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
