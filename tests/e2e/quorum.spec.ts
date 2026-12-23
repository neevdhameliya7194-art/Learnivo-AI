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

test('Quorum lab: strict and stale quorums, crashes, read repair, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('read repair');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 558');
  await page.getByTestId('lab-quorum').click();
  await expect(page).toHaveURL(/\/lab\/quorum$/);

  await expect(page.getByTestId('qr-answer')).toHaveText('R + W = 4 > N = 3: reads always see the newest write. In this run, both reads returned the newest value.');
  await expect(page.getByTestId('lab-note')).toHaveText('1. 5 is stored as version 1 on copies 1 and 2, so the write succeeds. Still behind: copy 3.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('qr-event')).toHaveText('Event: down 1');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('6. Asks copies 2 and 3 and takes the highest version, 2: 8. That is the newest value.');
  await both(page, '/lab/quorum majority', findings);

  await page.getByTestId('qr-example-1').click();
  await expect(page.getByTestId('qr-answer')).toHaveText('R + W = 2 ≤ N = 3: reads can be stale. In this run, 2 of 2 reads returned an old value.');
  await expect(page.getByTestId('qr-line').nth(1)).toHaveText('With every copy up and R of them picked at random, a read misses the last write with chance C(2, 1) ÷ C(3, 1) = 2/3 = 0.6667.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('2. Asks copy 3 and takes the highest version, 0: 0. That is stale: the newest is 5, version 1.');
  await both(page, '/lab/quorum stale', findings);

  await page.getByTestId('qr-example-2').click();
  await expect(page.getByTestId('qr-line').nth(3)).toHaveText('One copy down is enough to block writes, and reads keep working with up to 2 down.');
  await page.getByTestId('qr-example-3').click();
  await page.getByTestId('qr-repair').click();
  for (let i = 0; i < 8; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('9. Asks copies 2, 3 and 4 and takes the highest version, 2: b. That is the newest value. Read repair brings copy 2 up to version 2.');
  await both(page, '/lab/quorum five copies', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('qr-script').fill('down 9');
  await expect(page.getByTestId('qr-error')).toHaveText('There is no copy 9. The copies are numbered 1 to 5. Showing the last answer that worked.');
  await expect(page.getByTestId('qr-answer')).toContainText('2 of 3 reads returned the newest value');
  await page.getByTestId('qr-script').fill('write z, read');
  await expect(page.getByTestId('qr-error')).toHaveCount(0);
  await expect(page.getByTestId('qr-answer')).toContainText('In this run, the read returned the newest value.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=quorum&seed=7');
  const set = practiceSet(7, 5, ['quorum']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Quorum replication');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
