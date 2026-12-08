import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The TCP lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('TCP congestion control lab: Reno, Tahoe, timeout, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-tag-computer-networks').click();
  await page.getByTestId('lab-tcp').click();
  await expect(page).toHaveURL(/\/lab\/tcp$/);

  // Reno, threshold 8, three duplicate ACKs in round 8 (window 12): continue from 6.
  await expect(page.getByTestId('tcp-answer')).toHaveText('Window in round 13: 10 segments');
  await expect(page.getByTestId('tcp-summary')).toHaveText('TCP Reno. Segments sent in 13 rounds: 97. Largest window: 12. Threshold at the end: 6.');
  await expect(page.getByTestId('tcp-round')).toHaveCount(13);
  await expect(page.getByTestId('tcp-round').nth(7)).toContainText('3 duplicate ACKs detected in this round.');
  await expect(page.getByTestId('tcp-round').nth(8)).toContainText('threshold = 12 ÷ 2 = 6. Reno continues from the new threshold');
  await expect(page.getByTestId('tcp-note')).toContainText('threshold + 3');
  await both(page, '/lab/tcp reno', findings);

  // Tahoe goes back to 1.
  await page.getByTestId('tcp-variant-tahoe').click();
  await expect(page.getByTestId('tcp-answer')).toHaveText('Window in round 13: 7 segments');
  await expect(page.getByTestId('tcp-summary')).toContainText('TCP Tahoe. Segments sent in 13 rounds: 77.');
  await expect(page.getByTestId('tcp-round').nth(11)).toContainText('it stops at the threshold, 6');

  // A timeout, and a mistake keeps the last trace.
  await page.getByTestId('tcp-example-1').click();
  await expect(page.getByTestId('tcp-answer')).toHaveText('Window in round 10: 6 segments');
  await page.getByTestId('tcp-losses').fill('5 crash');
  await expect(page.getByTestId('tcp-error')).toContainText('is not a loss');
  await expect(page.getByTestId('tcp-answer')).toHaveText('Window in round 10: 6 segments');
  await page.getByTestId('tcp-losses').fill('12 dup');
  await expect(page.getByTestId('tcp-error')).toContainText('The loss in round 12 is after the last round (10).');
  await both(page, '/lab/tcp error', findings);
  await page.getByTestId('tcp-example-3').click();
  await expect(page.getByTestId('tcp-answer')).toHaveText('Window in round 10: 14 segments');
  await expect(page.getByTestId('tcp-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=tcp&seed=4');
  const set = practiceSet(4, 5, ['tcp']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('TCP congestion window');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
