import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The access-time lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('average memory access time lab: two levels both ways, one cache, three levels, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('hierarchy');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 148');
  await page.getByTestId('lab-average').click();
  await expect(page).toHaveURL(/\/lab\/amat$/);

  await expect(page.getByTestId('amat-answer')).toHaveText('Average access time 5 ns with hierarchical access: 20 times faster than main memory alone. 2% of accesses go all the way to main memory.');
  await expect(page.getByTestId('amat-formula')).toHaveText('2 + 0.1 × (10 + 0.2 × 100) = 5 ns');
  await expect(page.getByTestId('amat-table')).toContainText('112');
  await both(page, '/lab/amat hierarchical', findings);

  await page.getByTestId('amat-sim').click();
  await expect(page.getByTestId('amat-answer')).toHaveText('Average access time 4.6 ns with simultaneous access: 21.74 times faster than main memory alone. 2% of accesses go all the way to main memory.');
  await expect(page.getByTestId('amat-formula')).toHaveText('0.9 × 2 + 0.08 × 10 + 0.02 × 100 = 4.6 ns');
  await both(page, '/lab/amat simultaneous', findings);

  await page.getByTestId('amat-example-0').click();
  await expect(page.getByTestId('amat-formula')).toHaveText('10 + 0.2 × 100 = 30 ns');
  await page.getByTestId('amat-example-3').click();
  await expect(page.getByTestId('amat-formula')).toHaveText('1 + 0.05 × (5 + 0.3 × (20 + 0.4 × 120)) = 2.27 ns');
  await page.getByTestId('amat-sim').click();
  await expect(page.getByTestId('amat-answer')).toHaveText('Average access time 2.025 ns with simultaneous access: 59.26 times faster than main memory alone. 0.6% of accesses go all the way to main memory.');

  // Mistakes keep the last answer.
  await page.getByTestId('amat-hier').click();
  await page.getByTestId('amat-levels').fill('4 1.5');
  await expect(page.getByTestId('amat-error')).toContainText('Level L1: the hit ratio must be between 0 and 1 (or 0% to 100%).');
  await expect(page.getByTestId('amat-formula')).toHaveText('1 + 0.05 × (5 + 0.3 × (20 + 0.4 × 120)) = 2.27 ns');
  await page.getByTestId('amat-levels').fill('4 90%');
  await page.getByTestId('amat-memory').fill('50');
  await expect(page.getByTestId('amat-error')).toHaveCount(0);
  await expect(page.getByTestId('amat-answer')).toHaveText('Average access time 9 ns with hierarchical access: 5.556 times faster than main memory alone. 10% of accesses go all the way to main memory.');
  await page.getByTestId('amat-memory').fill('0');
  await expect(page.getByTestId('amat-error')).toContainText('The main memory access time must be a positive number of nanoseconds.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=amat&seed=7');
  const set = practiceSet(7, 5, ['amat']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Memory hierarchy access time');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
