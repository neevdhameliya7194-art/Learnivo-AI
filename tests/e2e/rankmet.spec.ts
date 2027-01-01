import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Ranking lab: nDCG, precision, best exchange, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('ndcg');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 829');
  await page.getByTestId('lab-search').click();
  await expect(page).toHaveURL(/\/lab\/rankmet$/);

  await expect(page.getByTestId('rkm-answer')).toHaveText('nDCG@5 = 0.8614. Of the top 5, 3 are relevant: precision 0.6, recall 0.75.');
  await expect(page.getByTestId('rkm-swap')).toHaveText('Best single repair: exchange places 3 and 6. That gives nDCG@5 = 1.');
  await auditBoth(page, '/lab/rankmet mostly right', findings);
  await page.getByTestId('rkm-linear').click();
  await expect(page.getByTestId('rkm-dcg')).toHaveText('DCG@5 = 4.693, best possible 5.693. nDCG = 4.693 ÷ 5.693 = 0.8243.');

  await page.getByTestId('rkm-example-2').click();
  await expect(page.getByTestId('rkm-answer')).toHaveText('nDCG@3 = 0.7039. Of the top 3, 2 are relevant: precision 0.6667, recall 0.6667.');
  await expect(page.getByTestId('rkm-ap')).toHaveText('Average precision = mean of P@i at the 3 relevant results = 0.7222. The first relevant result is at place 1, so the reciprocal rank is 1.');
  await auditBoth(page, '/lab/rankmet yes or no', findings);
  await page.getByTestId('rkm-example-3').click();
  await expect(page.getByTestId('rkm-answer')).toHaveText('nDCG@4 = 1, the best possible. Of the top 4, 4 are relevant: precision 1, recall 1.');
  await expect(page.getByTestId('rkm-swap')).toHaveText('No exchange of two results can improve this order.');

  // Mistakes keep the last answer.
  await page.getByTestId('rkm-grades').fill('0 0');
  await expect(page.getByTestId('rkm-error')).toHaveText('At least one result must be relevant: a grade above 0. Showing the last answer that worked.');
  await expect(page.getByTestId('rkm-answer')).toContainText('nDCG@4 = 1');
  await page.getByTestId('rkm-grades').fill('0 0 0 2');
  await expect(page.getByTestId('rkm-error')).toHaveCount(0);
  await expect(page.getByTestId('rkm-swap')).toHaveText('Best single repair: exchange places 1 and 4. That gives nDCG@4 = 1.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=rankmet&seed=7');
  const set = practiceSet(7, 5, ['rankmet']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Ranking quality');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
