import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The central limit theorem lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Central limit theorem lab: dice, coin tosses, a skewed population, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('central limit');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 191');
  await page.getByTestId('lab-central').click();
  await expect(page).toHaveURL(/\/lab\/clt$/);

  await expect(page.getByTestId('clt-answer')).toHaveText('For n = 4 the sample mean has mean 3.5 and standard error 0.8539; P(X̄ ≤ 3) = 0.3356 exactly and ≈ 0.2791 by the normal curve.');
  await expect(page.getByTestId('clt-summary')).toHaveText('Population: μ = 3.5, σ = 1.708, skewness 0.');
  await expect(page.getByTestId('clt-line-5')).toHaveText('With a continuity correction of half a step (0.5 on the sum): 0.3303 (error −0.005374).');
  await expect(page.getByTestId('lab-note')).toHaveText('n = 1: X̄ takes 6 values; mean 3.5, standard error σ/√n = 1.708/√1 = 1.708, skewness 0. P(X̄ ≤ 3) = 0.5 exactly, 0.3848 by the normal curve.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('n = 2: X̄ takes 11 values; mean 3.5, standard error σ/√n = 1.708/√2 = 1.208, skewness 0. P(X̄ ≤ 3) = 0.4167 exactly, 0.3394 by the normal curve.');
  await both(page, '/lab/clt die', findings);

  // Coin tosses: the exact answer is the binomial probability.
  await page.getByTestId('clt-example-1').click();
  await expect(page.getByTestId('clt-answer')).toHaveText('For n = 20 the sample mean has mean 0.5 and standard error 0.1118; P(X̄ ≤ 0.6) = 0.8684 exactly and ≈ 0.8145 by the normal curve.');
  await expect(page.getByTestId('clt-line-5')).toHaveText('With a continuity correction of half a step (0.5 on the sum): 0.8682 (error −0.0001883).');

  // A skewed population: skewness falls as γ/√n.
  await page.getByTestId('clt-example-2').click();
  await expect(page.getByTestId('clt-line-2')).toHaveText('E[X̄] = μ = 0.9048; standard error σ/√n = 1.191/√10 = 0.3768; skewness γ/√n = 0.45.');
  await both(page, '/lab/clt skewed', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('clt-n').fill('40');
  await expect(page.getByTestId('clt-error')).toContainText('The sample size n must be a whole number from 1 to 30.');
  await expect(page.getByTestId('clt-answer')).toHaveText('For n = 10 the sample mean has mean 0.9048 and standard error 0.3768; P(X̄ ≤ 1) = 0.672 exactly and ≈ 0.5998 by the normal curve.');
  await page.getByTestId('clt-n').fill('10');
  await page.getByTestId('clt-weights').fill('1 2 3');
  await expect(page.getByTestId('clt-error')).toContainText('Give one weight for each of the 6 values (or leave the weights empty for equal chances).');
  await page.getByTestId('clt-example-3').click();
  await expect(page.getByTestId('clt-error')).toHaveCount(0);
  await expect(page.getByTestId('clt-answer')).toHaveText('For n = 30 the sample mean has mean 1 and standard error 0.5477; P(X̄ ≤ 1.5) = 0.8245 exactly and ≈ 0.8193 by the normal curve.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=clt&seed=7');
  const set = practiceSet(7, 5, ['clt']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Central limit theorem');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
