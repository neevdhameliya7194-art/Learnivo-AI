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

test('Wi-Fi backoff lab: counters, freezing, collisions, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('802.11');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 704');
  await page.getByTestId('lab-wi-fi').click();
  await expect(page).toHaveURL(/\/lab\/dcf$/);

  await expect(page.getByTestId('dc-answer')).toHaveText('6 frames delivered and 0 collisions in 1872 µs. 64.1% of the time carries data that arrives.');
  await expect(page.getByTestId('lab-note')).toHaveText('A reaches 0 after 3 idle slots and sends alone: success. Frozen: B at 2 and C at 7. For its next frame A draws 6 from 0 to 15.');
  await expect(page.getByTestId('dc-time')).toHaveText('From 0 to 321 µs: DIFS 34 + 3 × 9 + data 200 + SIFS 16 + ACK 44.');
  await expect(page.getByTestId('dc-table')).toContainText('B ok');
  await both(page, '/lab/dcf three stations', findings);

  await page.getByTestId('dc-example-1').click();
  await expect(page.getByTestId('dc-answer')).toHaveText('4 frames delivered and 1 collision in 1731 µs. 46.2% of the time carries data that arrives.');
  await expect(page.getByTestId('lab-note')).toContainText('A and B reach 0 together after 4 idle slots: collision, nobody gets an ACK.');
  await both(page, '/lab/dcf collision', findings);
  await page.getByTestId('dc-example-2').click();
  await expect(page.getByTestId('dc-answer')).toContainText('5 frames delivered and 3 collisions in 2460 µs.');
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/dcf nothing to send', findings);
  await page.getByTestId('dc-example-3').click();
  await expect(page.getByTestId('dc-answer')).toHaveText('3 frames delivered and 0 collisions in 6462 µs. 92.9% of the time carries data that arrives.');

  // Mistakes keep the last answer.
  await page.getByTestId('dc-stations').fill('A: 20');
  await expect(page.getByTestId('dc-error')).toHaveText('A: number 1 is 20, but the window is 0 to 15 for a new frame. Showing the last answer that worked.');
  await expect(page.getByTestId('dc-answer')).toContainText('3 frames delivered');
  await page.getByTestId('dc-stations').fill('A: 2');
  await expect(page.getByTestId('dc-error')).toHaveCount(0);
  await expect(page.getByTestId('dc-answer')).toContainText('1 frame delivered and 0 collisions');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=dcf&seed=7');
  const set = practiceSet(7, 5, ['dcf']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Wi-Fi backoff');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
