import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Macro lab: tables, a default value, a macro inside a macro, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('macro');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 831');
  await page.getByTestId('lab-macro').click();
  await expect(page).toHaveURL(/\/lab\/macroproc$/);

  await expect(page.getByTestId('mac-answer')).toHaveText('2 macro calls: the program goes from 4 lines to 10. The MDT holds 5 lines.');
  await expect(page.getByTestId('lab-note')).toHaveText('SWAP P, Q: the MNT sends us to MDT line 1. ALA: #1 = P, #2 = Q. It becomes 4 lines.');
  await auditBoth(page, '/lab/macroproc swap', findings);

  await page.getByTestId('mac-example-1').click();
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('INCR K, BY=2: the MNT sends us to MDT line 1. ALA: #1 = K, #2 = 2. It becomes 3 lines.');
  await page.getByTestId('mac-example-2').click();
  await expect(page.getByTestId('mac-answer')).toHaveText('4 macro calls: the program goes from 4 lines to 6. The MDT holds 6 lines.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('SAVE AX (inside another macro): the MNT sends us to MDT line 1. ALA: #1 = AX. It becomes 1 line.');
  await auditBoth(page, '/lab/macroproc nested', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('mac-text').fill('MACRO\nT &A\nT &A\nMEND\nT 1');
  await expect(page.getByTestId('mac-error')).toHaveText('T leads back to itself, so the expansion would never end. Showing the last answer that worked.');
  await expect(page.getByTestId('mac-answer')).toContainText('4 macro calls');
  await page.getByTestId('mac-text').fill('MACRO\nT &A\nOP &A\nMEND\nT 1');
  await expect(page.getByTestId('mac-error')).toHaveCount(0);
  await expect(page.getByTestId('mac-answer')).toHaveText('1 macro call: the program goes from 1 line to 1. The MDT holds 2 lines.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=macroproc&seed=7');
  const set = practiceSet(7, 5, ['macroproc']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Macro processor');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
