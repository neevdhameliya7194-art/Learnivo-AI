import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The link delay lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('link delays and sliding window: three protocols, units, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-tag-computer-networks').click();
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 10 of 135');
  await page.getByTestId('lab-link').click();
  await expect(page).toHaveURL(/\/lab\/netflow$/);

  // Stop-and-wait on a long link: a = 10, so 1/21.
  await expect(page.getByTestId('net-efficiency')).toHaveText('Stop-and-wait: 4.762% efficient');
  await expect(page.getByTestId('net-times')).toHaveText('Tt = 1 ms, Tp = 10 ms, throughput = 47.62 kbps');
  await expect(page.getByText('a = 10', { exact: true })).toBeVisible();
  await expect(page.getByTestId('net-step')).toHaveCount(7);
  await expect(page.getByTestId('net-step').nth(4)).toHaveText('5. Efficiency = Tt ÷ (Tt + 2·Tp) = 1 ÷ (1 + 2a) = 1 ÷ 21 = 4.762%.');
  await expect(page.getByTestId('net-full-window')).toContainText('⌈1 + 2a⌉ = 21 frames');
  await expect(page.getByTestId('net-min-frame')).toContainText('= 20000 bits (2500 bytes)');
  await expect(page.getByTestId('net-rtt')).toHaveText('Round-trip propagation time: 2 × Tp = 20 ms.');
  await both(page, '/lab/netflow stop-and-wait', findings);

  // Go-Back-N over a satellite hop.
  await page.getByTestId('net-example-1').click();
  await expect(page.getByTestId('net-efficiency')).toHaveText('Go-Back-N: 53.85% efficient');
  await expect(page.getByTestId('net-times')).toHaveText('Tt = 20 ms, Tp = 120 ms, throughput = 26.92 kbps');
  await expect(page.getByTestId('net-step').last()).toHaveText('7. Sequence numbers: Go-Back-N needs at least N + 1 = 8, so ⌈log₂ 8⌉ = 3 bits.');
  await page.getByTestId('net-window').fill('20');
  await expect(page.getByTestId('net-efficiency')).toHaveText('Go-Back-N: 100% efficient');
  await expect(page.getByTestId('net-step').nth(4)).toContainText('capped at 100%');
  await both(page, '/lab/netflow go-back-n', findings);

  // Classic Ethernet numbers.
  await page.getByTestId('net-example-2').click();
  await expect(page.getByTestId('net-times')).toContainText('Tt = 51.2 µs, Tp = 12.5 µs');
  await expect(page.getByTestId('net-min-frame')).toContainText('= 250 bits (31.25 bytes)');

  // Selective Repeat, with the frame typed in bytes.
  await page.getByTestId('net-example-3').click();
  await expect(page.getByTestId('net-efficiency')).toHaveText('Selective Repeat: 72.73% efficient');
  await expect(page.getByTestId('net-step').last()).toHaveText('7. Sequence numbers: Selective Repeat needs at least 2N = 16, so ⌈log₂ 16⌉ = 4 bits.');

  // Mistakes keep the last answer on screen.
  await page.getByTestId('net-window').fill('0');
  await expect(page.getByText('The window size must be a whole number from 1 to 1024.')).toBeVisible();
  await page.getByTestId('net-rate').fill('fast');
  await expect(page.getByText('Type a value such as 1 Mbps or 56 kbps.')).toBeVisible();
  await page.getByTestId('net-distance').fill('10 furlongs');
  await expect(page.getByText('"furlongs" is not a unit this field knows. Type a value such as 2000 km or 500 m.')).toBeVisible();
  await expect(page.getByTestId('net-efficiency')).toHaveText('Selective Repeat: 72.73% efficient');

  // Practise.
  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=saw&seed=4');
  const set = practiceSet(4, 5, ['saw']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Stop-and-wait and sliding window');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
