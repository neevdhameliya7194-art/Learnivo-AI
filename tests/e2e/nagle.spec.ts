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

test('Nagle lab: collected letters, delayed ACK, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('nagle');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 817');
  await page.getByTestId('lab-nagle’s').click();
  await expect(page).toHaveURL(/\/lab\/nagle$/);

  await expect(page.getByTestId('ng-answer')).toHaveText('With Nagle: 4 segments, last byte at 350 ms. Without: 8 segments, last byte at 260 ms.');
  await expect(page.getByTestId('ng-why').nth(1)).toHaveText('Segment 2 at 100 ms: everything was acknowledged.');
  await both(page, '/lab/nagle typing', findings);
  await page.getByTestId('ng-off').click();
  await expect(page.getByTestId('ng-why')).toHaveCount(8);

  await page.getByTestId('ng-on').click();
  await page.getByTestId('ng-example-1').click();
  await expect(page.getByTestId('ng-answer')).toHaveText('With Nagle: 2 segments, last byte at 55 ms. Without: 2 segments, last byte at 5 ms.');
  await expect(page.getByTestId('ng-ack').first()).toHaveText('45 ms: bytes up to 100, timer of 40 ms ran out.');
  await both(page, '/lab/nagle delayed', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ng-writes').fill('0:100, 200');
  await expect(page.getByTestId('ng-error')).toHaveText('"200" is not readable. Write time:bytes, such as 30:1. Showing the last answer that worked.');
  await expect(page.getByTestId('ng-answer')).toContainText('last byte at 55 ms');
  await page.getByTestId('ng-writes').fill('0:300');
  await expect(page.getByTestId('ng-error')).toHaveCount(0);
  await expect(page.getByTestId('ng-answer')).toHaveText('Nagle changes nothing here: 1 segment, and the last byte arrives at 5 ms.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=nagle&seed=7');
  const set = practiceSet(7, 5, ['nagle']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Nagle’s algorithm');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
