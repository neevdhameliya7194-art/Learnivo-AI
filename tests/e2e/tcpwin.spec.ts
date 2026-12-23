import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The window scaling lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Window scaling lab: bandwidth-delay product, shift, wrap-around, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('wrap-around');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 588');
  await page.getByTestId('lab-window').click();
  await expect(page).toHaveURL(/\/lab\/tcpwin$/);

  await expect(page.getByTestId('tw-answer')).toHaveText('The pipe holds 12.5 MB; the plain 64 KB window gives 5.243 Mbps and a window scale shift of 8 fills the link. Sequence numbers wrap in 34.36 s, within one MSL, so TCP needs timestamps (PAWS) to tell old segments from new.');
  await expect(page.getByTestId('tw-line-2')).toHaveText('Window scale shift S = ⌈log₂(1.25×10^7 ÷ 65,535)⌉ = 8: window 65,535 × 2^8 = 16.78 MB ≥ the pipe.');
  await expect(page.getByTestId('tw-bits')).toHaveText('34 sequence-number bits would be needed for no repeat within one MSL; TCP has 32.');
  await expect(page.getByTestId('tw-shifts')).toContainText('16.78 MB');
  await both(page, '/lab/tcpwin gigabit', findings);

  await page.getByTestId('tw-example-2').click();
  await expect(page.getByTestId('tw-answer')).toHaveText('The pipe holds 750 kB; the plain 64 KB window gives 0.8738 Mbps and a window scale shift of 4 fills the link. Sequence numbers wrap in 57.27 min, longer than one MSL, so wrap-around is safe.');
  await expect(page.getByTestId('tw-line-1')).toHaveText('With the plain 16-bit window of 65,535 bytes: throughput ≤ 65,535 × 8 ÷ 0.6 s = 0.8738 Mbps, so only 8.738% of the link is used.');
  await both(page, '/lab/tcpwin satellite', findings);

  await page.getByTestId('tw-example-1').click();
  await expect(page.getByTestId('tw-answer')).toContainText('no window scaling is needed');

  // Mistakes keep the last answer.
  await page.getByTestId('tw-rtt').fill('0');
  await expect(page.getByTestId('tw-error')).toContainText('The round-trip time must be a number from 0.01 to 10,000 ms.');
  await expect(page.getByTestId('tw-answer')).toContainText('The pipe holds 12.5 kB');
  await page.getByTestId('tw-rtt').fill('50');
  await expect(page.getByTestId('tw-error')).toHaveCount(0);
  await expect(page.getByTestId('tw-answer')).toContainText('The pipe holds 625 kB');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=tcpwin&seed=7');
  const set = practiceSet(7, 5, ['tcpwin']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Window scaling and sequence wrap-around');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
