import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The demand paging lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Demand paging lab: effective access time, slowdown, fault-rate limit, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('demand paging');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 820');
  await page.getByTestId('lab-demand').click();
  await expect(page).toHaveURL(/\/lab\/demandpg$/);

  await expect(page.getByTestId('dp-answer')).toHaveText('With one page fault in every 1000 accesses, the effective access time is 8.2 µs: 41 times the 200 ns memory access, with 97.56% of the time spent on page faults. To stay within 10% slower there must be at most one fault in every 399990 accesses, so this rate is too high.');
  await expect(page.getByTestId('dp-step-0')).toHaveText('Page-fault rate p = 1 / 1000');
  await expect(page.getByTestId('dp-step-1')).toHaveText('Page-fault service time = 8 ms = 8000000 ns');
  await expect(page.getByTestId('dp-step-2')).toHaveText('EAT = (1 − p) × memory access + p × fault time = (1 − 1/1000) × 200 + (1/1000) × 8000000 = 199.8 + 8000 = 8199.8 ns');
  await expect(page.getByTestId('dp-step-3')).toHaveText('Slowdown = EAT / memory access = 8199.8 / 200 = 41');
  await expect(page.getByTestId('dp-step-4')).toHaveText('Part of the time spent on page faults = 8000 / 8199.8 = 97.56%');
  await expect(page.getByTestId('dp-step-5')).toHaveText('For at most 10% slower: p × (8000000 − 200) ≤ 0.1 × 200, so p ≤ 20 / 7999800: no more than one fault in every 399990 accesses');
  await both(page, '/lab/demandpg textbook', findings);

  await page.getByTestId('dp-example-1').click();
  await expect(page.getByTestId('dp-answer')).toHaveText('With one page fault in every 400000 accesses, the effective access time is 220 ns: 1.1 times the 200 ns memory access, with 9.091% of the time spent on page faults. To stay within 10% slower there must be at most one fault in every 399990 accesses, which this rate meets.');
  await both(page, '/lab/demandpg rare faults', findings);

  await page.getByTestId('dp-example-2').click();
  await expect(page.getByTestId('dp-answer')).toHaveText('With one page fault in every 10000 accesses, the effective access time is 110 ns: 1.1 times the 100 ns memory access, with 9.092% of the time spent on page faults. To stay within 5% slower there must be at most one fault in every 19980 accesses, so this rate is too high.');
  await expect(page.getByTestId('dp-step-2')).toHaveText('EAT = (1 − p) × memory access + p × fault time = (1 − 1/10000) × 100 + (1/10000) × 100000 = 99.99 + 10 = 109.99 ns');

  await page.getByTestId('dp-example-3').click();
  await expect(page.getByTestId('dp-answer')).toHaveText('With one page fault in every 50 accesses, the effective access time is 200.1 µs: 2001 times the 100 ns memory access, with 99.95% of the time spent on page faults. To stay within 10% slower there must be at most one fault in every 999990 accesses, so this rate is too high.');
  await both(page, '/lab/demandpg thrashing', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('dp-example-0').click();
  await page.getByTestId('dp-access').fill('0');
  await expect(page.getByTestId('dp-error')).toHaveText('Type the memory access time in nanoseconds as a number above 0 and up to 10000, such as 200. Showing the last answer that worked.');
  await expect(page.getByTestId('dp-answer')).toContainText('the effective access time is 8.2 µs');
  await page.getByTestId('dp-access').fill('200');
  await expect(page.getByTestId('dp-error')).toHaveCount(0);
  await page.getByTestId('dp-fault').fill('0.0001');
  await expect(page.getByTestId('dp-error')).toHaveText('Type the page-fault service time in milliseconds as a number from 0.001 to 1000, such as 8. Showing the last answer that worked.');
  await page.getByTestId('dp-fault').fill('8');
  await page.getByTestId('dp-every').fill('2.5');
  await expect(page.getByTestId('dp-error')).toHaveText('Type how many accesses there are for each page fault as a whole number from 1 to 1000000000, such as 1000. Showing the last answer that worked.');
  await expect(page.getByTestId('dp-answer')).toContainText('one page fault in every 1000 accesses');
  await page.getByTestId('dp-every').fill('1');
  await expect(page.getByTestId('dp-answer')).toHaveText('With a page fault on every access, the effective access time is 8 ms: 40000 times the 200 ns memory access, with 100% of the time spent on page faults. To stay within 10% slower there must be at most one fault in every 399990 accesses, so this rate is too high.');
  await page.getByTestId('dp-slower').fill('0');
  await expect(page.getByTestId('dp-error')).toHaveText('Type the slowdown you can accept as a percentage above 0 and up to 1000, such as 10. Showing the last answer that worked.');
  await expect(page.getByTestId('dp-answer')).toContainText('To stay within 10% slower');
  await page.getByTestId('dp-slower').fill('10');

  // A tolerance wide enough for any fault rate.
  await page.getByTestId('dp-access').fill('1000');
  await page.getByTestId('dp-fault').fill('0.002');
  await page.getByTestId('dp-every').fill('3');
  await page.getByTestId('dp-slower').fill('100');
  await expect(page.getByTestId('dp-answer')).toHaveText('With one page fault in every 3 accesses, the effective access time is 1.333 µs: 1.333 times the 1 µs memory access, with 50% of the time spent on page faults. Even a fault on every access stays within 100% slower.');
  await page.getByTestId('dp-fault').fill('0.001');
  await expect(page.getByTestId('dp-error')).toHaveText('The page-fault service time must be longer than the memory access time. Showing the last answer that worked.');
  await both(page, '/lab/demandpg any rate with error', findings);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=demandpg&seed=7');
  const set = practiceSet(7, 5, ['demandpg']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Demand paging: cost of a page fault');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
