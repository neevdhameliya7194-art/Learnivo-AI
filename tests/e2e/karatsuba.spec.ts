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

test('Karatsuba lab: split, three products, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('karatsuba');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 550');
  await page.getByTestId('lab-karatsuba').click();
  await expect(page).toHaveURL(/\/lab\/karatsuba$/);

  await expect(page.getByTestId('ka-answer')).toHaveText('1234 × 5678 = 7006652. Karatsuba used 13 products of single digits, 3 fewer than the school method’s 16.');
  await expect(page.getByTestId('lab-note')).toHaveText('1234 × 5678: cut off 2 digits, so a = 12, b = 34, c = 56, d = 78. ac = 672, bd = 2652, (a + b)(c + d) = 46 × 134 = 6164. Middle: 6164 − 672 − 2652 = 2840.');
  await expect(page.getByTestId('ka-role')).toHaveText('Level 1: the whole product');
  await both(page, '/lab/karatsuba four digits', findings);
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('ka-role')).toHaveText('Level 2: ac of the call above');

  await page.getByTestId('ka-example-2').click();
  await expect(page.getByTestId('ka-line').first()).toHaveText('3141592 × 2718281 = ac·10^6 + middle·10^3 + bd = 8537238000000 + 2491677000 + 166352 = 8539729843352.');
  await both(page, '/lab/karatsuba seven digits', findings);
  await page.getByTestId('ka-example-3').click();
  await expect(page.getByTestId('ka-answer')).toHaveText('99 × 99 = 9801. Karatsuba used 5 products of single digits, 1 more than the school method’s 4.');

  // Mistakes keep the last answer.
  await page.getByTestId('ka-x').fill('12345678');
  await expect(page.getByTestId('ka-error')).toHaveText('Keep the first number to 7 digits. Showing the last answer that worked.');
  await expect(page.getByTestId('ka-answer')).toContainText('99 × 99 = 9801.');
  await page.getByTestId('ka-x').fill('12');
  await expect(page.getByTestId('ka-error')).toHaveCount(0);
  await expect(page.getByTestId('ka-answer')).toContainText('12 × 99 = 1188.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=karatsuba&seed=7');
  const set = practiceSet(7, 5, ['karatsuba']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Karatsuba multiplication');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
