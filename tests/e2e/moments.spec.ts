import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The moments lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Moments lab: conversion formulas, tables, classes, shape, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('kurtosis');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 316');
  await page.getByTestId('lab-moments').click();
  await expect(page).toHaveURL(/\/lab\/moments$/);

  await expect(page.getByTestId('mo-answer')).toHaveText('Mean 7, variance μ2 = 16, μ3 = −64, μ4 = 162; β1 = 1, β2 = 0.6328. The distribution is negatively skewed and platykurtic.');
  await expect(page.getByTestId('mo-step-2')).toHaveText('μ3 = μ′3 − 3μ′2μ′1 + 2μ′1³ = 40 − 120 + 16 = −64.');
  await expect(page.getByTestId('mo-step-3')).toHaveText('μ4 = μ′4 − 4μ′3μ′1 + 6μ′2μ′1² − 3μ′1⁴ = 50 − 320 + 480 − 48 = 162.');
  await both(page, '/lab/moments about 5', findings);

  await page.getByTestId('mo-example-2').click();
  await expect(page.getByTestId('mo-answer')).toHaveText('Mean 2.65, variance μ2 = 1.027, μ3 = 0.4717, μ4 = 2.84; β1 = 0.2052, β2 = 2.69. The distribution is positively skewed and platykurtic.');
  await expect(page.getByTestId('mo-step-0')).toHaveText('Take A = 3 and d = x − A. With N = 20: μ′1 = Σfd/N = −7/20 = −0.35, μ′2 = 1.15, μ′3 = −0.65, μ′4 = 2.95.');
  await expect(page.getByTestId('mo-table')).toContainText('−7');
  await expect(page.getByTestId('mo-step-6')).toHaveText('Karl Pearson: Sk = 3(mean − median)/σ = 3(2.65 − 2.5)/1.014 = 0.4439.');
  await both(page, '/lab/moments frequency table', findings);

  await page.getByTestId('mo-example-3').click();
  await expect(page.getByTestId('mo-step-1')).toHaveText('Median class 20–30: median = L + (N/2 − cf)/f × h = 20 + (25 − 15)/20 × 10 = 25.');
  await expect(page.getByTestId('mo-shape')).toHaveText('Skewness: symmetric (no skew). Kurtosis: platykurtic (β2 < 3: flatter than normal).');
  await page.getByTestId('mo-example-4').click();
  await expect(page.getByTestId('mo-answer')).toHaveText('Mean 2.6, variance μ2 = 2.94, μ3 = 10.99, μ4 = 82.04; β1 = 4.755, β2 = 9.491. The distribution is positively skewed and leptokurtic.');

  // Mistakes keep the last answer.
  await page.getByTestId('mo-text').fill('4 4 4');
  await expect(page.getByTestId('mo-error')).toHaveText('All the values are equal, so the spread is 0 and skewness and kurtosis are not defined. Showing the last answer that worked.');
  await expect(page.getByTestId('mo-answer')).toContainText('leptokurtic');
  await page.getByTestId('mo-text').fill('2 3 7 8 10');
  await page.getByTestId('mo-origin').fill('7');
  await expect(page.getByTestId('mo-error')).toHaveCount(0);
  await expect(page.getByTestId('mo-answer')).toHaveText('Mean 6, variance μ2 = 9.2, μ3 = −3.6, μ4 = 122; β1 = 0.01664, β2 = 1.441. The distribution is negatively skewed and platykurtic.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=moments&seed=7');
  const set = practiceSet(7, 5, ['moments']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Moments, skewness and kurtosis');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
