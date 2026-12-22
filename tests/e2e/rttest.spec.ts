import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The RTT lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('RTT lab: textbook and RFC order, Karn backoff, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('jacobson');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 527');
  await page.getByTestId('lab-round-trip').click();
  await expect(page).toHaveURL(/\/lab\/rttest$/);

  // Kurose and Ross: start at 100 and 5 ms, estimate updated first.
  await expect(page.getByTestId('rtt-answer')).toHaveText('After 5 samples: EstimatedRTT = 106.7 ms, DevRTT = 12.89 ms, timeout = 158.3 ms (106.7 + 4 × 12.89).');
  await expect(page.getByTestId('rtt-table')).toContainText('100.8');
  await expect(page.getByTestId('rtt-note-1')).toHaveText('1. EstimatedRTT = 0.875·100 + 0.125·106, then DevRTT = 0.75·DevRTT + 0.25·|106 − 100.8|.');
  await both(page, '/lab/rttest textbook', findings);

  // The same samples in the RFC 6298 order.
  await page.getByTestId('rtt-order-rfc').click();
  await expect(page.getByTestId('rtt-answer')).toHaveText('After 5 samples: EstimatedRTT = 106.7 ms, DevRTT = 14.57 ms, timeout = 165 ms (106.7 + 4 × 14.57).');

  // Timeouts double the timeout and give no sample.
  await page.getByTestId('rtt-example-2').click();
  await expect(page.getByTestId('rtt-note-1')).toHaveText('1. First sample: EstimatedRTT = 100, DevRTT = 100/2 = 50.');
  await expect(page.getByTestId('rtt-note-3')).toHaveText('3. Timeout: the segment is sent again and the timeout doubles to 545 ms. Its ACK gives no sample (Karn).');
  await expect(page.getByTestId('rtt-note-4')).toHaveText('4. Timeout: the segment is sent again and the timeout doubles to 1090 ms. Its ACK gives no sample (Karn).');
  await both(page, '/lab/rttest backoff', findings);

  // Mistakes keep the last answer.
  const before = await page.getByTestId('rtt-answer').textContent();
  await page.getByTestId('rtt-samples').fill('x 100');
  await expect(page.getByTestId('rtt-error')).toHaveText('Without starting values the first entry must be a sample, not x. Showing the last answer that worked.');
  await expect(page.getByTestId('rtt-answer')).toHaveText(before!);
  await page.getByTestId('rtt-samples').fill('100 120 x 110');
  await page.getByTestId('rtt-alpha').fill('2');
  await expect(page.getByTestId('rtt-error')).toContainText('α must be above 0 and at most 1 (TCP uses 0.125).');
  await page.getByTestId('rtt-alpha').fill('0.125');
  await expect(page.getByTestId('rtt-error')).toHaveCount(0);
  await expect(page.getByTestId('rtt-answer')).toHaveText('After 3 samples and 1 timeout: EstimatedRTT = 103.4 ms, DevRTT = 33.75 ms, timeout = 238.4 ms (103.4 + 4 × 33.75).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=rtt&seed=7');
  const set = practiceSet(7, 5, ['rtt']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('TCP RTT estimate and timeout');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
