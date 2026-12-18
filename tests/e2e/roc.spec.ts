import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The ROC lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('ROC lab: AUC, pairs check, Youden, a threshold, ties, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('auc');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 395');
  await page.getByTestId('lab-roc').click();
  await expect(page).toHaveURL(/\/lab\/roc$/);

  await expect(page.getByTestId('ro-answer')).toHaveText('AUC = 0.8 (good). At threshold 0.54, TPR = 0.8 and FPR = 0.4.');
  await expect(page.getByTestId('ro-matrix')).toHaveText('TP 4 · FP 2 · FN 1 · TN 3');
  await expect(page.getByTestId('ro-step-3')).toHaveText('4. Check by pairs: of the 25 (positive, negative) pairs, 20 have the positive scored higher: 20/25 = 0.8.');
  await both(page, '/lab/roc ten examples', findings);

  await page.getByTestId('ro-best').click();
  await expect(page.getByTestId('ro-answer')).toHaveText('AUC = 0.8 (good). At threshold 0.55, TPR = 0.8 and FPR = 0.2.');
  await page.getByTestId('ro-example-2').click();
  await expect(page.getByTestId('ro-answer')).toHaveText('AUC = 0.625 (weak). At threshold 0.6, TPR = 0.75 and FPR = 0.5.');
  await expect(page.getByTestId('ro-step-3')).toHaveText('4. Check by pairs: of the 16 (positive, negative) pairs, 8 have the positive scored higher and 4 are tied (half each): (8 + 4/2)/16 = 0.625.');
  await page.getByTestId('ro-example-3').click();
  await expect(page.getByTestId('ro-answer')).toHaveText('AUC = 0.1111 (worse than chance: the scores are mostly upside down). At threshold 0.5, TPR = 0.3333 and FPR = 0.6667.');
  await both(page, '/lab/roc upside down', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ro-data').fill('0.9 1, 0.4 2');
  await expect(page.getByTestId('ro-error')).toHaveText('The label in "0.4 2" must be 1 (positive) or 0 (negative). Showing the last answer that worked.');
  await expect(page.getByTestId('ro-answer')).toContainText('AUC = 0.1111');
  await page.getByTestId('ro-data').fill('0.95 1, 0.85 1, 0.75 1, 0.4 0, 0.3 0, 0.2 0');
  await expect(page.getByTestId('ro-error')).toHaveCount(0);
  await expect(page.getByTestId('ro-answer')).toHaveText('AUC = 1 (excellent). At threshold 0.5, TPR = 1 and FPR = 0.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=roc&seed=7');
  const set = practiceSet(7, 5, ['roc']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('ROC curve and AUC');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
