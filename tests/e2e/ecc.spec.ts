import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// This lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Elliptic curve lab: points, double-and-add, ECDH, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('elliptic');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 498');
  await page.getByTestId('lab-elliptic').click();
  await expect(page).toHaveURL(/\/lab\/ecc$/);

  await expect(page.getByTestId('ecc-answer')).toHaveText('Alice and Bob share the secret point (13, 10) = 3 × 10 × G.');
  await expect(page.getByTestId('ecc-line').nth(1)).toHaveText('G has order 19: 19G = O. G generates every point.');
  await expect(page.getByTestId('lab-note')).toHaveText('Bit 1 is 1. The leading bit is 1: start with G = (5, 1).');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Bit 2 is 1. Double: 2·(5, 1) = (6, 3), λ = (3·5² + 2)/(2·1) = 13 mod 17. The bit is 1, so add G: (6, 3) + (5, 1) = (10, 6), λ = (1 − 3)/(5 − 6) = 2 mod 17.');
  await both(page, '/lab/ecc small curve', findings);

  await page.getByTestId('ecc-example-2').click();
  await expect(page.getByTestId('ecc-answer')).toHaveText('Alice and Bob share the secret point (161, 69) = 121 × 203 × G.');
  await expect(page.getByTestId('ecc-line').nth(2)).toHaveText('Alice publishes A = 121G = (115, 48); Bob publishes B = 203G = (130, 203).');
  await expect(page.getByTestId('ecc-table')).toContainText('121G');
  await both(page, '/lab/ecc bigger keys', findings);

  await page.getByTestId('ecc-example-3').click();
  await expect(page.getByTestId('ecc-answer')).toHaveText('The shared point is O, so these keys give no usable secret: 19 × 4 is a multiple of the order 19.');

  // Mistakes keep the last answer.
  await page.getByTestId('ecc-g').fill('5, 2');
  await expect(page.getByTestId('ecc-error')).toHaveText('(5, 2) is not on the curve: y² = 4 but x³ + ax + b = 1 (mod 17). Showing the last answer that worked.');
  await expect(page.getByTestId('ecc-answer')).toContainText('no usable secret');
  await page.getByTestId('ecc-g').fill('5, 1');
  await page.getByTestId('ecc-ka').fill('6');
  await expect(page.getByTestId('ecc-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=ecc&seed=7');
  const set = practiceSet(7, 5, ['ecc']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Elliptic curve keys');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
