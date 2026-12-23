import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The I/O transfer lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('I/O transfer lab: polling, interrupts and DMA, a device too fast, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('interrupts');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 2 of 588');
  await page.getByTestId('lab-programmed').click();
  await expect(page).toHaveURL(/\/lab\/iotransfer$/);

  await expect(page.getByTestId('io-answer')).toHaveText('CPU time: polling 20%, interrupts 25%, DMA 0.15%');
  await expect(page.getByTestId('io-line-poll')).toHaveText('Polling: the CPU must poll at least once per 16-byte transfer, 4 MB/s ÷ 16 B = 250,000 per second × 400 cycles = 100 million cycles per second, 20% of 500 MHz');
  await expect(page.getByTestId('io-line-dma')).toHaveText('DMA: the CPU only sets up and finishes each 8 kB block, 4 MB/s ÷ 8 kB = 500 per second × 1500 cycles = 750,000 cycles per second, 0.15% of 500 MHz');
  await expect(page.getByTestId('io-best')).toHaveText('DMA takes the least CPU time here.');
  await both(page, '/lab/iotransfer disk', findings);

  // The unit chip turns 4 MB/s into 4 kB/s: every share falls 1000 times.
  await page.getByTestId('io-unit-kB').click();
  await expect(page.getByTestId('io-answer')).toHaveText('CPU time: polling 0.02%, interrupts 0.025%, DMA 0.00015%');
  await page.getByTestId('io-example-1').click();
  await expect(page.getByTestId('io-answer')).toHaveText('CPU time: polling 2%, interrupts 2.5%, DMA 0.001875%');
  await page.getByTestId('io-example-2').click();
  await expect(page.getByTestId('io-answer')).toHaveText('CPU time: polling 2%, interrupts 1%, DMA 0.005%');
  await page.getByTestId('io-example-3').click();
  await expect(page.getByTestId('io-line-interrupt')).toContainText('500% of 1000 MHz (more than the whole CPU: data would be lost)');
  await expect(page.getByTestId('io-line-dma')).toHaveText('DMA: the CPU only sets up and finishes each 64 kB block, 100 MB/s ÷ 64 kB = 1,563 per second × 5000 cycles = 7.813 million cycles per second, 0.7813% of 1000 MHz');
  await both(page, '/lab/iotransfer too fast', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('io-unitBytes').fill('2.5');
  await expect(page.getByTestId('io-error')).toHaveText('Type the bytes moved per poll or interrupt as a whole number, 1 or more. Showing the last answer that worked.');
  await expect(page.getByTestId('io-answer')).toHaveText('CPU time: polling 250%, interrupts 500%, DMA 0.7813%');
  await page.getByTestId('io-unitBytes').fill('4');
  await page.getByTestId('io-cyclesDma').fill('');
  await expect(page.getByTestId('io-error')).toContainText('Type the cycles per DMA block, a number above 0.');
  await page.getByTestId('io-cyclesDma').fill('2500');
  await expect(page.getByTestId('io-error')).toHaveCount(0);
  await expect(page.getByTestId('io-answer')).toHaveText('CPU time: polling 250%, interrupts 500%, DMA 0.3906%');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=iotransfer&seed=7');
  const set = practiceSet(7, 5, ['iotransfer']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Polling, interrupts and DMA');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
