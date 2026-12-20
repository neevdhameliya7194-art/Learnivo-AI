import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The inclusion–exclusion lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Inclusion–exclusion lab: multiples, terms, Venn regions, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('multiples');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 426');
  await page.getByTestId('lab-inclusion–exclusion').click();
  await expect(page).toHaveURL(/\/lab\/incexc$/);

  await expect(page.getByTestId('ie-answer')).toHaveText('74 of the numbers 1 to 100 are multiples of 2, 3 or 5 (103 − 32 + 3 = 74), so 26 are multiples of none of them and 48 of exactly one.');
  await expect(page.getByTestId('ie-exactly')).toContainText('exactly 2');
  await expect(page.getByTestId('ie-exactly')).toContainText('23');
  await expect(page.getByTestId('ie-terms')).toContainText('2 and 3 and 5');
  await both(page, '/lab/incexc three divisors', findings);

  await page.getByTestId('ie-example-1').click();
  await expect(page.getByTestId('ie-answer')).toHaveText('543 of the numbers 1 to 1000 are multiples of 3, 5 or 7 (675 − 141 + 9 = 543), so 457 are multiples of none of them and 420 of exactly one.');
  await page.getByTestId('ie-example-2').click();
  await expect(page.getByTestId('ie-answer')).toHaveText('33 of the numbers 1 to 100 are multiples of 4 or 6 (41 − 8 = 33), so 67 are multiples of none of them and 25 of exactly one.');
  await expect(page.getByTestId('ie-terms')).toContainText('12');
  await both(page, '/lab/incexc two divisors', findings);
  await page.getByTestId('ie-example-3').click();
  await expect(page.getByTestId('ie-answer')).toHaveText('7715 of the numbers 1 to 10000 are multiples of 2, 3, 5 or 7 (11761 − 4807 + 808 − 47 = 7715), so 2285 are multiples of none of them and 4383 of exactly one.');
  await expect(page.getByTestId('ie-novenn')).toBeVisible();

  // Mistakes keep the last answer.
  await page.getByTestId('ie-divisors').fill('3, 5, 3');
  await expect(page.getByTestId('ie-error')).toContainText('3 is listed twice; each divisor appears once.');
  await expect(page.getByTestId('ie-answer')).toContainText('7715 of the numbers');
  await page.getByTestId('ie-example-0').click();
  await page.getByTestId('ie-divisors').fill('2, 3, 7');
  await expect(page.getByTestId('ie-error')).toHaveCount(0);
  await expect(page.getByTestId('ie-answer')).toHaveText('72 of the numbers 1 to 100 are multiples of 2, 3 or 7 (97 − 27 + 2 = 72), so 28 are multiples of none of them and 49 of exactly one.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=incexc&seed=7');
  const set = practiceSet(7, 5, ['incexc']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Counting multiples by inclusion–exclusion');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
