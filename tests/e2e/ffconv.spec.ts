import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The flip-flop conversion lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Flip-flop conversion lab: conversion table, K-maps, equations, check, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('flip-flop conversion');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 502');
  await page.getByTestId('lab-flip-flop').click();
  await expect(page).toHaveURL(/\/lab\/ffconv$/);

  await expect(page.getByTestId('ff-answer')).toHaveText("To build a D flip-flop from a JK flip-flop: J = D, K = D'.");
  await expect(page.getByTestId('ff-check')).toHaveText('Check: the finished circuit gives the right next state on all 4 allowed rows.');
  await expect(page.getByTestId('ff-row')).toHaveCount(4);
  await expect(page.getByTestId('ff-row').nth(1)).toHaveText('010X10 ✓');
  await both(page, '/lab/ffconv D from JK', findings);

  await page.getByTestId('ff-example-1').click();
  await expect(page.getByTestId('ff-answer')).toHaveText("To build a JK flip-flop from an SR flip-flop: S = JQ', R = KQ.");
  await expect(page.getByTestId('ff-row')).toHaveCount(8);
  await page.getByTestId('ff-example-2').click();
  await expect(page.getByTestId('ff-answer')).toHaveText("To build a T flip-flop from a D flip-flop: D = T'Q + TQ'.");
  await page.getByTestId('ff-src-D').click();
  await page.getByTestId('ff-tgt-SR').click();
  await expect(page.getByTestId('ff-answer')).toHaveText("To build an SR flip-flop from a D flip-flop: D = S + R'Q.");
  await expect(page.getByTestId('ff-check')).toHaveText('Check: the finished circuit gives the right next state on all 6 allowed rows.');
  await expect(page.getByTestId('ff-row').nth(6)).toHaveText('110—Xnot allowed');
  await both(page, '/lab/ffconv SR from D', findings);

  // A mistake keeps the last answer.
  await page.getByTestId('ff-src-SR').click();
  await expect(page.getByTestId('ff-error')).toHaveText('Pick two different flip-flops: turning a flip-flop into itself needs no extra logic. Showing the last answer that worked.');
  await expect(page.getByTestId('ff-answer')).toHaveText("To build an SR flip-flop from a D flip-flop: D = S + R'Q.");
  await page.getByTestId('ff-src-T').click();
  await expect(page.getByTestId('ff-error')).toHaveCount(0);
  await expect(page.getByTestId('ff-answer')).toHaveText("To build an SR flip-flop from a T flip-flop: T = RQ + SQ'.");

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=ffconv&seed=7');
  const set = practiceSet(7, 5, ['ffconv']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Flip-flop conversion');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
