import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Trigram index lab: a wrong spelling, a piece of a word, false candidates, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('trigram');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 825');
  await page.getByTestId('lab-trigram').click();
  await expect(page).toHaveURL(/\/lab\/trigram$/);

  await expect(page.getByTestId('tgm-answer')).toHaveText('Found: Srinivasan (0.571), Shrinivasan (0.353), Sreenivas (0.313). The index left 5 of 7 rows to look at.');
  await expect(page.getByTestId('tgm-grams')).toContainText('The search has 11 trigrams: ␣␣s');
  await expect(page.getByTestId('lab-note')).toHaveText('"␣␣s" is in rows 1, 2, 3, 4, 7.');
  await page.getByTestId('lab-end').click();
  await auditBoth(page, '/lab/trigram wrong spelling', findings);
  await page.getByTestId('tgm-threshold').fill('0.5');
  await expect(page.getByTestId('tgm-answer')).toContainText('Found: Srinivasan (0.571). The index');

  await page.getByTestId('tgm-example-1').click();
  await expect(page.getByTestId('tgm-answer')).toHaveText('Found: Srinivasan, Shrinivasan. The index left 2 of 7 rows to look at.');
  await page.getByTestId('tgm-example-2').click();
  await expect(page.getByTestId('tgm-answer')).toHaveText('Found: Power station, Substation. The index left 3 of 5 rows to look at.');
  await page.getByTestId('lab-end').click();
  await auditBoth(page, '/lab/trigram false candidate', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('tgm-query').fill('gas station');
  await expect(page.getByTestId('tgm-error')).toHaveText('For a piece of a word, leave out the spaces. Showing the last answer that worked.');
  await expect(page.getByTestId('tgm-answer')).toContainText('Found: Power station, Substation.');
  await page.getByTestId('tgm-query').fill('st');
  await expect(page.getByTestId('tgm-error')).toHaveCount(0);
  await expect(page.getByTestId('tgm-answer')).toHaveText('Found: Power station, Static friction, Substation, Statistics. All 5 rows had to be read.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=trigram&seed=7');
  const set = practiceSet(7, 5, ['trigram']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Trigram index');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
