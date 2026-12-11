import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The chi-square lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('chi-square lab: equal shares, a ratio, a rejection, a small-count warning, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('goodness');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 124');
  await page.getByTestId('lab-chi-square').click();
  await expect(page).toHaveURL(/\/lab\/chisq$/);

  await expect(page.getByTestId('chi-answer')).toHaveText('χ² = 2.9: do not reject H₀ at 5%');
  await expect(page.getByTestId('chi-line-expected')).toHaveText('Expected counts: total 120 ÷ 6 categories gives E = 20 for each');
  await expect(page.getByTestId('chi-line-stat')).toHaveText('Test statistic: χ² = Σ(O − E)²/E = 0.2 + 0.2 + 0 + 1.25 + 1.25 + 0 = 2.9');
  await expect(page.getByTestId('chi-line-crit')).toHaveText('Critical value at 5% with 5 degrees of freedom: 11.07. Reject H₀ when χ² is larger.');
  await expect(page.getByTestId('chi-line-p')).toHaveText('p-value: P(χ² > 2.9) = 0.7154');
  await expect(page.getByTestId('chi-line-small')).toHaveCount(0);
  await both(page, '/lab/chisq die', findings);

  // The level of significance changes the critical value only.
  await page.getByTestId('chi-alpha-10').click();
  await expect(page.getByTestId('chi-line-crit')).toContainText('Critical value at 10% with 5 degrees of freedom: 9.236.');
  await page.getByTestId('chi-example-1').click();
  await expect(page.getByTestId('chi-answer')).toHaveText('χ² = 0.47: do not reject H₀ at 5%');
  await expect(page.getByTestId('chi-line-expected')).toHaveText('Expected counts: total 556 shared in the ratio 9 : 3 : 3 : 1 gives E = 312.8, 104.3, 104.3, 34.75');
  await page.getByTestId('chi-example-2').click();
  await expect(page.getByTestId('chi-answer')).toHaveText('χ² = 16: reject H₀ at 1%');
  await expect(page.getByTestId('chi-line-p')).toHaveText('p-value: P(χ² > 16) is less than 0.0001');
  await page.getByTestId('chi-example-3').click();
  await expect(page.getByTestId('chi-answer')).toHaveText('χ² = 4.769: do not reject H₀ at 5%');
  await expect(page.getByTestId('chi-line-small')).toContainText('Warning: an expected count is below 5.');
  await both(page, '/lab/chisq warning', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('chi-ratio').fill('1 2');
  await expect(page.getByTestId('chi-error')).toContainText('The expected ratio has 2 values, but there are 3 observed counts.');
  await expect(page.getByTestId('chi-answer')).toHaveText('χ² = 4.769: do not reject H₀ at 5%');
  await page.getByTestId('chi-ratio').fill('');
  await page.getByTestId('chi-observed').fill('8 2.5 3');
  await expect(page.getByTestId('chi-error')).toContainText('Observed: 2.5 is not a whole number.');
  await page.getByTestId('chi-observed').fill('50 30 20');
  await page.getByTestId('chi-ratio').fill('2:1:1');
  await expect(page.getByTestId('chi-error')).toHaveCount(0);
  await expect(page.getByTestId('chi-answer')).toHaveText('χ² = 2: do not reject H₀ at 5%');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=chisq&seed=7');
  const set = practiceSet(7, 5, ['chisq']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Chi-square statistic');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
