import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Keypad lab: scanning, ghost keys, diodes, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('keypad');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 829');
  await page.getByTestId('lab-keypad').click();
  await expect(page).toHaveURL(/\/lab\/keymatrix$/);

  await expect(page.getByTestId('kmx-answer')).toHaveText('Pressed: 1, 6. The chip reads: 1, 6. No ghost keys.');
  await page.getByTestId('kmx-example-1').click();
  await expect(page.getByTestId('kmx-answer')).toHaveText('Pressed: 1, 3, 7. The chip reads: 1, 3, 7, 9. 1 ghost key: 9.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Row 3 is low. Columns 1 and 3 read 0, so the chip sees 7 and 9. 9 is a ghost: the current goes through 7, 1, 3.');
  await auditBoth(page, '/lab/keymatrix ghost', findings);
  await page.getByTestId('kmx-diodes').click();
  await expect(page.getByTestId('kmx-answer')).toHaveText('Pressed: 1, 3, 7. The chip reads: 1, 3, 7. No ghost keys.');
  await auditBoth(page, '/lab/keymatrix diodes', findings);
  await page.getByTestId('kmx-diodes').click();
  // Tapping keys: let go of 3, press 5.
  await page.getByTestId('kmx-key-3').click();
  await page.getByTestId('kmx-key-5').click();
  await expect(page.getByTestId('kmx-answer')).toHaveText('Pressed: 1, 5, 7. The chip reads: 1, 5, 7. No ghost keys.');

  // Mistakes keep the last answer.
  await page.getByTestId('kmx-keys').fill('1 X');
  await expect(page.getByTestId('kmx-error')).toHaveText('There is no key "X" on this keypad. Showing the last answer that worked.');
  await expect(page.getByTestId('kmx-answer')).toContainText('Pressed: 1, 5, 7.');
  await page.getByTestId('kmx-keys').fill('1');
  await expect(page.getByTestId('kmx-error')).toHaveCount(0);
  await page.getByTestId('kmx-pad-phone').click();
  await expect(page.getByTestId('kmx-pins')).toContainText('12 keys on 4 + 3 = 7 pins.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=keymatrix&seed=7');
  const set = practiceSet(7, 5, ['keymatrix']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Keypad scanning');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
