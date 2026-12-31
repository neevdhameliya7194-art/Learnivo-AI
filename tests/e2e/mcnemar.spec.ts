import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('McNemar lab: exact p, chi-square, two classifiers, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('discordant');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 822');
  await page.getByTestId('lab-mcnemar').click();
  await expect(page).toHaveURL(/\/lab\/mcnemar$/);

  await expect(page.getByTestId('mn-answer')).toHaveText('A real change at the 5% level: exact p = 0.004077. Yes went from 35% to 50%.');
  await expect(page.getByTestId('mn-exact')).toHaveText('Exact: 2 × P(X ≤ 5) with X from Binomial(25, ½), at most 1. p = 0.004077.');
  await expect(page.getByTestId('mn-chi')).toHaveText('χ² = (5 − 20)² ÷ (5 + 20) = 9, so p = 0.0027.');
  await both(page, '/lab/mcnemar course', findings);
  await page.getByTestId('mn-example-1').click();
  await expect(page.getByTestId('mn-answer')).toHaveText('Not enough evidence of a change at the 5% level: exact p = 0.6072. Yes went from 89% to 86%.');
  await both(page, '/lab/mcnemar classifiers', findings);
  await page.getByTestId('mn-example-2').click();
  await expect(page.getByTestId('mn-answer')).toContainText('exact p = 0.07031');
  await expect(page.getByTestId('mn-corrected')).toHaveText('With Edwards’ correction χ² = (|1 − 7| − 1)² ÷ 8 = 3.125, so p = 0.0771.');
  await both(page, '/lab/mcnemar few changes', findings);
  // Mistakes keep the last answer.
  await page.getByTestId('mn-b').fill('x');
  await expect(page.getByTestId('mn-error')).toHaveText('“Yes, then no” is a whole number of pairs from 0 to 500. Showing the last answer that worked.');
  await expect(page.getByTestId('mn-answer')).toContainText('exact p = 0.07031');
  await page.getByTestId('mn-b').fill('7');
  await expect(page.getByTestId('mn-error')).toHaveCount(0);
  await expect(page.getByTestId('mn-answer')).toContainText('No difference: as many pairs changed one way as the other (exact p = 1).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=mcnemar&seed=7');
  const set = practiceSet(7, 5, ['mcnemar']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('McNemar’s test for paired data');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
