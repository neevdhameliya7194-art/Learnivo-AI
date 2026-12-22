import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The AdaBoost lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('AdaBoost lab: stumps, weights, alpha, the vote, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('adaboost');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 553');
  await page.getByTestId('lab-adaboost').click();
  await expect(page).toHaveURL(/\/lab\/adaboost$/);

  await expect(page.getByTestId('ab-answer')).toHaveText('After 3 rounds the boosted classifier gets 5 of 5 training points right (training error 0); the bound ∏2√(ε(1 − ε)) is 0.5164.');
  await expect(page.getByTestId('ab-round')).toHaveText('Round 1: stump x > 2.5 → −, else +. ε = 0.2, α = ½ ln((1 − ε)/ε) = 0.6931. Wrong: 5, now holding half the weight.');
  await expect(page.getByTestId('lab-note')).toHaveText('Round 1 of 3. 1 training point wrong after the vote.');
  await expect(page.getByTestId('ab-weights')).toContainText('0.125');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('ab-round')).toHaveText('Round 2: stump x > 0.5 → +, else −. ε = 0.25, α = ½ ln((1 − ε)/ε) = 0.5493. Wrong: 3, 4, now holding half the weight.');
  await expect(page.getByTestId('ab-table')).toContainText('x > 4.5 → +, else −');
  await both(page, '/lab/adaboost five points', findings);

  await page.getByTestId('ab-example-1').click();
  await expect(page.getByTestId('ab-answer')).toHaveText('After 4 rounds the boosted classifier gets 8 of 8 training points right (training error 0); the bound ∏2√(ε(1 − ε)) is 0.4472.');
  await page.getByTestId('ab-example-3').click();
  await expect(page.getByTestId('ab-stopped')).toHaveText("Round 1's stump makes no mistakes (ε = 0, α would be infinite), so boosting stops: that stump is the classifier.");
  await expect(page.getByTestId('ab-round')).toHaveText('Round 1: stump x > 3.5 → +, else − gets every point right.');
  await both(page, '/lab/adaboost one stump', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ab-points').fill('1+ 2x');
  await expect(page.getByTestId('ab-error')).toHaveText('"2x" is not a point. Write the value then its label, such as 2.5+ or 4−. Showing the last answer that worked.');
  await expect(page.getByTestId('ab-answer')).toContainText('gets 5 of 5 training points right');
  await page.getByTestId('ab-points').fill('1+ 2+ 3− 4− 5+');
  await page.getByTestId('ab-rounds').fill('1');
  await expect(page.getByTestId('ab-error')).toHaveCount(0);
  await expect(page.getByTestId('ab-answer')).toHaveText('After 1 round the boosted classifier gets 4 of 5 training points right (training error 0.2); the bound ∏2√(ε(1 − ε)) is 0.8.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=adaboost&seed=7');
  const set = practiceSet(7, 5, ['adaboost']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('AdaBoost with stumps');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
