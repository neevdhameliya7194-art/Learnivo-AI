import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The medium access lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('medium access lab: pure and slotted ALOHA, CSMA/CD minimum frame and efficiency, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('aloha');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 100');
  await page.getByTestId('lab-aloha').click();
  await expect(page).toHaveURL(/\/lab\/mac$/);

  await expect(page.getByTestId('mac-answer')).toHaveText('Pure ALOHA: throughput S = 0.13534 at G = 1');
  await expect(page.getByTestId('mac-line-tfr')).toHaveText('Frame time: Tfr = frame size/bit rate = 200 bits/200 kbps = 1 ms');
  await expect(page.getByTestId('mac-line-g')).toHaveText('Offered load: G = frames per second × Tfr = 1000 × 1 ms = 1 frame per frame time');
  await expect(page.getByTestId('mac-line-vulnerable')).toHaveText('Vulnerable time = 2 × Tfr = 2 ms: a frame is lost if any other starts within one frame time before or after it.');
  await expect(page.getByTestId('mac-line-s')).toHaveText('Throughput: S = G × e^(−2G) = 1 × e^(−2) = 0.13534 (13.534%)');
  await expect(page.getByTestId('mac-line-delivered')).toHaveText('Successful frames per second = S/Tfr = 0.13534/1 ms = about 135, which is 13.534% of the 1000 sent.');
  await expect(page.getByTestId('mac-other')).toHaveText('Slotted ALOHA at the same load would give S = 0.36788 (36.788%).');
  await expect(page.getByTestId('mac-table')).toContainText('0.184');
  await both(page, '/lab/mac pure aloha', findings);

  await page.getByTestId('mac-load-500').click();
  await expect(page.getByTestId('mac-answer')).toHaveText('Pure ALOHA: throughput S = 0.18394 at G = 0.5');
  await expect(page.getByTestId('mac-line-delivered')).toContainText('= about 184, which is 36.788% of the 500 sent.');
  await page.getByTestId('mac-slotted').click();
  await expect(page.getByTestId('mac-answer')).toHaveText('Slotted ALOHA: throughput S = 0.30327 at G = 0.5');
  await expect(page.getByTestId('mac-line-vulnerable')).toHaveText('Vulnerable time = Tfr = 1 ms: frames start only at slot boundaries, so a frame is lost only if another picks the same slot.');
  await expect(page.getByTestId('mac-line-s')).toHaveText('Throughput: S = G × e^(−G) = 0.5 × e^(−0.5) = 0.30327 (30.327%)');
  await expect(page.getByTestId('mac-line-max')).toHaveText('The most slotted ALOHA can carry is S = 1/e = 0.368 (36.8%), at G = 1.');

  // Mistakes keep the last answer.
  await page.getByTestId('mac-fps').fill('0');
  await expect(page.getByTestId('mac-error')).toContainText('Type the number of frames per second as a positive number, like 1000.');
  await expect(page.getByTestId('mac-answer')).toHaveText('Slotted ALOHA: throughput S = 0.30327 at G = 0.5');
  await page.getByTestId('mac-fps').fill('1000000');
  await expect(page.getByTestId('mac-error')).toContainText('That load is more than 50 frames per frame time');
  await page.getByTestId('mac-fps').fill('250');
  await expect(page.getByTestId('mac-error')).toHaveCount(0);
  await expect(page.getByTestId('mac-line-delivered')).toContainText('= about 195,');

  await page.getByTestId('mac-tool-csma').click();
  await expect(page.getByTestId('mac-answer')).toHaveText('Minimum frame 512 bits, efficiency 23.697%');
  await expect(page.getByTestId('mac-line-tp')).toHaveText('Propagation time: Tp = distance/speed = 5120 m/(200000000 m/s) = 25.6 µs');
  await expect(page.getByTestId('mac-line-min')).toHaveText('Minimum frame size = 2 × Tp × bit rate = 51.2 µs × 10 Mbps = 512 bits (64 bytes)');
  await expect(page.getByTestId('mac-line-a')).toHaveText('a = Tp/Tfr = 25.6 µs/51.2 µs = 0.5');
  await expect(page.getByTestId('mac-line-eff')).toHaveText('Efficiency ≈ 1/(1 + 6.44a) = 1/(1 + 6.44 × 0.5) = 0.23697 (23.697%)');
  await expect(page.getByTestId('mac-line-detect')).toHaveText('A 512-bit frame is at least the minimum, so every collision is detected while the frame is still being sent.');
  await both(page, '/lab/mac csma', findings);
  await page.getByTestId('mac-cable-1').click();
  await expect(page.getByTestId('mac-answer')).toHaveText('Minimum frame 250 bits, efficiency 93.713%');
  await page.getByTestId('mac-cable-2').click();
  await expect(page.getByTestId('mac-answer')).toHaveText('Minimum frame 2500 bits, efficiency 5.9799%');
  await expect(page.getByTestId('mac-line-detect')).toHaveText('A 512-bit frame is shorter than the minimum of 2500 bits: it can finish before a collision is heard, so it must be padded.');
  await both(page, '/lab/mac csma short frame', findings);
  await page.getByTestId('mac-speed').fill('400000000');
  await expect(page.getByTestId('mac-error')).toContainText('Use a propagation speed in m/s of at most 300,000,000 (the speed of light).');
  await expect(page.getByTestId('mac-answer')).toHaveText('Minimum frame 2500 bits, efficiency 5.9799%');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('2 topics chosen.');
  await page.goto('/lab/practice?topic=aloha,csmacd&seed=9');
  const set = practiceSet(9, 5, ['aloha', 'csmacd']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText(q.name);
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
