import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Chebyshev and Markov lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Chebyshev and Markov lab: exact tails against both bounds, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('chebyshev');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 519');
  await page.getByTestId('lab-chebyshev').click();
  await expect(page).toHaveURL(/\/lab\/chebyshev$/);

  await expect(page.getByTestId('cb-answer')).toHaveText('P(|X − 0| ≥ 2) = 0.0455 exactly; Chebyshev’s bound is 0.25.');
  await expect(page.getByTestId('cb-markov')).toHaveText('Markov’s inequality does not apply: X can be negative.');
  await expect(page.getByTestId('cb-a')).toHaveCount(0);
  await expect(page.getByTestId('cb-line-3')).toHaveText('So at least 0.75 of the probability lies within 2 standard deviations; here the true share is 0.9545.');
  await both(page, '/lab/chebyshev normal', findings);

  await page.getByTestId('cb-example-2').click();
  await expect(page.getByTestId('cb-answer')).toHaveText('P(|X − 50| ≥ 10) = 0.05689 exactly; Chebyshev’s bound is 0.25.');
  await expect(page.getByTestId('cb-markov')).toHaveText('P(X ≥ 55) = 0.1841 exactly; Markov’s bound is 0.9091.');
  await both(page, '/lab/chebyshev binomial', findings);

  await page.getByTestId('cb-dist-uniform').click();
  await expect(page.getByTestId('cb-answer')).toHaveText('P(|X − 6| ≥ 5.196) = 0.134 exactly; Chebyshev’s bound is 0.4444.');
  await expect(page.getByTestId('cb-markov')).toHaveText('P(X ≥ 9) = 0.25 exactly; Markov’s bound is 0.6667.');
  await page.getByTestId('cb-example-3').click();
  await expect(page.getByTestId('cb-answer')).toHaveText('P(|X − 4| ≥ 6) = 0.008132 exactly; Chebyshev’s bound is 0.1111.');
  await both(page, '/lab/chebyshev poisson', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('cb-k').fill('0');
  await expect(page.getByTestId('cb-error')).toHaveText('k (the number of standard deviations) must be more than 0 and at most 20. Showing the last answer that worked.');
  await expect(page.getByTestId('cb-answer')).toHaveText('P(|X − 4| ≥ 6) = 0.008132 exactly; Chebyshev’s bound is 0.1111.');
  await page.getByTestId('cb-k').fill('2');
  await expect(page.getByTestId('cb-error')).toHaveCount(0);
  await expect(page.getByTestId('cb-line-1')).toHaveText('The two tails are X ≤ 0 and X ≥ 8; together they have probability 0.06945.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=chebyshev&seed=7');
  const set = practiceSet(7, 5, ['chebyshev']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Chebyshev and Markov inequalities');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
