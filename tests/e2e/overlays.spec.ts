import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Overlays lab: longest path, calls, memory, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('larger than memory');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 814');
  await page.getByTestId('lab-overlays').click();
  await expect(page).toHaveURL(/\/lab\/overlays$/);

  await expect(page.getByTestId('ovl-answer')).toHaveText('With overlays 14 KB of memory is enough, instead of 40 KB. The longest path is Root → A → E.');
  await expect(page.getByTestId('lab-note')).toHaveText('Root is loaded first and always stays: 2 KB read.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Call F: B, F read from disk, 8 KB, over A, E.');
  await expect(page.getByTestId('ovl-read')).toHaveText('This run reads 52 KB from disk. Loading everything once would read 40 KB.');
  await auditBoth(page, '/lab/overlays eight modules', findings);

  await page.getByTestId('ovl-example-1').click();
  await expect(page.getByTestId('ovl-answer')).toHaveText('With overlays 140 KB of memory is enough, instead of 210 KB. The longest path is Tables → Pass2.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Call Pass2: Pass2 read from disk, 80 KB, over Pass1.');
  await auditBoth(page, '/lab/overlays assembler', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ovl-calls').fill('Pass3');
  await expect(page.getByTestId('ovl-error')).toHaveText('Pass3 is called but is not one of the modules. Showing the last answer that worked.');
  await expect(page.getByTestId('ovl-answer')).toContainText('140 KB');
  await page.getByTestId('ovl-example-3').click();
  await expect(page.getByTestId('ovl-error')).toHaveCount(0);
  await expect(page.getByTestId('ovl-answer')).toContainText('Overlays save nothing here');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=overlays&seed=7');
  const set = practiceSet(7, 5, ['overlays']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Overlays');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
