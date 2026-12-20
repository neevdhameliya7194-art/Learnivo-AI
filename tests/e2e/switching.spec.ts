import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The switching lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Switching lab: circuit, message and packet times, the pipeline, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('store-and-forward');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 450');
  await page.getByTestId('lab-switching').click();
  await expect(page).toHaveURL(/\/lab\/switching$/);

  await expect(page.getByTestId('ps-answer')).toHaveText('Packet switching is fastest: 102.8 ms, against 133 ms for circuit switching and 244 ms for message switching.');
  await expect(page.getByTestId('ps-line-4')).toHaveText('Packet: (k + n − 1)·tₚ + n·d = (10 + 3 − 1) × 8.32 + 3 × 1 = 102.8 ms.');
  await expect(page.getByTestId('ps-packets')).toHaveText('10 packets on 3 links: while link 2 forwards packet 1, link 1 already sends packet 2.');
  await both(page, '/lab/switching three hops', findings);

  await page.getByTestId('ps-example-1').click();
  await expect(page.getByTestId('ps-answer')).toHaveText('Message switching is fastest: 81.32 ms, against 131 ms for circuit switching and 84.2 ms for packet switching.');
  await expect(page.getByTestId('ps-packets')).toHaveText('10 packets on 1 link: with one link there is nothing to overlap, so the headers only add time.');
  await page.getByTestId('ps-example-2').click();
  await expect(page.getByTestId('ps-answer')).toHaveText('Circuit switching is fastest: 23 ms, against 48.32 ms for message switching and 30.48 ms for packet switching.');
  await expect(page.getByTestId('ps-line-4')).toHaveText('Packet: (k + n − 2)·tₚ + tₗ + n·d = (3 + 4 − 2) × 4.08 + 2.08 + 4 × 2 = 30.48 ms, where tₗ is the short last packet, which waits behind the one ahead.');
  await both(page, '/lab/switching short last packet', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ps-example-0').click();
  await page.getByTestId('ps-links').fill('9');
  await expect(page.getByTestId('ps-error')).toHaveText('The number of links is a whole number from 1 to 8. Showing the last answer that worked.');
  await expect(page.getByTestId('ps-answer')).toContainText('102.8 ms');
  await page.getByTestId('ps-payload').fill('10');
  await page.getByTestId('ps-links').fill('2');
  await expect(page.getByTestId('ps-error')).toHaveText('That makes 1000 packets; use at most 100 (bigger packets or a smaller message). Showing the last answer that worked.');
  await page.getByTestId('ps-payload').fill('1000');
  await expect(page.getByTestId('ps-error')).toHaveCount(0);
  await expect(page.getByTestId('ps-answer')).toHaveText('Packet switching is fastest: 93.52 ms, against 132 ms for circuit switching and 162.6 ms for message switching.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=switching&seed=7');
  const set = practiceSet(7, 5, ['switching']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Circuit, message and packet switching');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
