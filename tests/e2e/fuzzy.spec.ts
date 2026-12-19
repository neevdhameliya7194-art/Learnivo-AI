import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The fuzzy logic lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Fuzzy logic lab: fuzzify, fire, clip, defuzzify, a gap, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('fuzzy');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 400');
  await page.getByTestId('lab-fuzzy').click();
  await expect(page).toHaveURL(/\/lab\/fuzzy$/);

  await expect(page.getByTestId('fz-answer')).toHaveText('At x = 27 the input is warm 0.3 and hot 0.1333. The rules clip medium at 0.3 and fast at 0.1333. Centroid output = 56.27; mean of maximum = 50.');
  await expect(page.getByTestId('fz-rules-table')).toContainText('if warm then medium');
  await both(page, '/lab/fuzzy fan', findings);

  await page.getByTestId('fz-example-2').click();
  await expect(page.getByTestId('fz-answer')).toHaveText('At x = 25 the input is near 0.25 and medium 0.25. The rules clip gentle at 0.25 and hard at 0.25. Centroid output = 61.32; mean of maximum = 62.88.');

  await page.getByTestId('fz-example-4').click();
  await expect(page.getByTestId('fz-answer')).toHaveText('At x = 15 no rule fires (x is in no input set), so there is no output: the rule base has a gap here.');
  await expect(page.getByTestId('fz-area')).toHaveText('Area under the joined shape = 0: no output set is switched on.');
  await both(page, '/lab/fuzzy gap', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('fz-rules').fill('cold>zoom');
  await expect(page.getByTestId('fz-error')).toContainText('The rule cold>zoom uses zoom, which is not an output set.');
  await expect(page.getByTestId('fz-answer')).toContainText('no rule fires');
  await page.getByTestId('fz-rules').fill('cold>slow, hot>fast');
  await page.getByTestId('fz-x').fill('35');
  await expect(page.getByTestId('fz-error')).toHaveCount(0);
  await expect(page.getByTestId('fz-answer')).toHaveText('At x = 35 the input is hot 0.75. The rules clip fast at 0.75. Centroid output = 82.5; mean of maximum = 93.75.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=fuzzy&seed=7');
  const set = practiceSet(7, 5, ['fuzzy']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Fuzzy inference');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
