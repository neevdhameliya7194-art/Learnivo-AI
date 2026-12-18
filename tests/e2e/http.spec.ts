import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The HTTP response time lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('HTTP response time lab: four methods, DNS, transmission, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('persistent');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 394');
  await page.getByTestId('lab-http').click();
  await expect(page).toHaveURL(/\/lab\/http$/);

  await expect(page.getByTestId('ht-answer')).toHaveText('Persistent with pipelining is fastest at 300 ms (non-persistent, one at a time: 2200 ms; non-persistent, 5 parallel: 600 ms; persistent, no pipelining: 1200 ms).');
  await expect(page.getByTestId('ht-line')).toHaveCount(5);
  await expect(page.getByTestId('ht-line').nth(2)).toHaveText('Non-persistent, 5 parallel: 2 × 100 for the base file + 2 rounds (⌈10 ÷ 5⌉) × 2 × 100 = 600 ms');
  await both(page, '/lab/http ten objects', findings);

  await page.getByTestId('ht-example-1').click();
  await expect(page.getByTestId('ht-answer')).toHaveText('Persistent with pipelining is fastest at 120 ms (non-persistent, one at a time: 420 ms; non-persistent, 5 parallel: 180 ms; persistent, no pipelining: 260 ms).');
  await expect(page.getByTestId('ht-line').nth(1)).toHaveText('DNS lookups add 60 ms once, before the first connection.');
  await expect(page.getByText('DNS lookup', { exact: true })).toBeVisible();

  await page.getByTestId('ht-example-2').click();
  await expect(page.getByTestId('ht-line').nth(4)).toHaveText('Persistent with pipelining: 2 × 50 + 1 × 50 + 5 × 10 = 200 ms');
  await expect(page.getByText('Sending objects', { exact: true })).toBeVisible();
  await both(page, '/lab/http slow link', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ht-parallel').fill('0');
  await expect(page.getByTestId('ht-error')).toContainText('The parallel connections must be a whole number from 1 to 20.');
  await expect(page.getByTestId('ht-answer')).toContainText('fastest at 200 ms');
  await page.getByTestId('ht-parallel').fill('4');
  await expect(page.getByTestId('ht-error')).toHaveCount(0);
  await expect(page.getByTestId('ht-answer')).toHaveText('Persistent with pipelining is fastest at 200 ms (non-persistent, one at a time: 550 ms; non-persistent, 4 parallel: 250 ms; persistent, no pipelining: 350 ms).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=http&seed=7');
  const set = practiceSet(7, 5, ['http']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('HTTP response time');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
