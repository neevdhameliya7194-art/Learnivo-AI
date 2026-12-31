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

test('GCD test lab: dependences, arcs, bounds, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('anti-dependence arc');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 802');
  await page.getByTestId('lab-gcd').click();
  await expect(page).toHaveURL(/\/lab\/gcdtest$/);

  await expect(page.getByTestId('gt-answer')).toHaveText('gcd(2, 2) = 2 does not divide 1, so no two rounds touch the same element. The loop can run in parallel.');
  await expect(page.getByTestId('gt-loop')).toHaveText('for i = 1 to 8: X[2i] = X[2i + 1] + 1');
  await expect(page.getByTestId('gt-test')).toHaveText('Round x writes and round y reads the same element when 2x − 2y = d − b = 1. The left side is always a multiple of 2, and 1 is not one.');
  await both(page, '/lab/gcdtest even and odd', findings);
  await page.getByTestId('gt-example-1').click();
  await expect(page.getByTestId('gt-answer')).toHaveText('gcd(1, 1) = 1 divides −1, and 7 pairs of rounds share an element. The rounds cannot simply run in parallel.');
  await expect(page.getByTestId('gt-kinds')).toHaveText('Flow dependences: 7. Anti-dependences: 0. They are always 1 round apart.');
  await page.getByTestId('gt-example-2').click();
  await expect(page.getByTestId('gt-answer')).toContainText('none falls inside these rounds');
  await page.getByTestId('gt-example-3').click();
  await expect(page.getByTestId('gt-kinds')).toHaveText('Flow dependences: 1. Anti-dependences: 1.');
  await both(page, '/lab/gcdtest mixed', findings);
  // Mistakes keep the last answer.
  await page.getByTestId('gt-a').fill('0');
  await expect(page.getByTestId('gt-error')).toHaveText('a is a whole number from −20 to 20, but not 0. Showing the last answer that worked.');
  await expect(page.getByTestId('gt-answer')).toContainText('gcd(2, 3) = 1 divides −5');
  await page.getByTestId('gt-a').fill('6');
  await expect(page.getByTestId('gt-error')).toHaveCount(0);
  await expect(page.getByTestId('gt-answer')).toHaveText('gcd(6, 3) = 3 does not divide −5, so no two rounds touch the same element. The loop can run in parallel.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=gcdtest&seed=7');
  const set = practiceSet(7, 5, ['gcdtest']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('GCD test for loops');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
