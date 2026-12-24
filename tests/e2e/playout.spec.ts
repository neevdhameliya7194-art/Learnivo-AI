import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The playout delay lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('VoIP playout delay lab: fixed against adaptive, late packets, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('talkspurt');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 691');
  await page.getByTestId('lab-voip').click();
  await expect(page).toHaveURL(/\/lab\/playout$/);

  await expect(page.getByTestId('po-answer')).toHaveText('Fixed 60 ms: 3 of 13 packets late (23.08 %). Adaptive (u = 0.1, K = 4): 2 late (15.38 %), average playout delay 64.46 ms.');
  await expect(page.getByTestId('po-spurts')).toHaveText('Adaptive playout delay per talkspurt: 1: 60 ms, 2: 69.66 ms.');
  await expect(page.getByTestId('lab-note')).toHaveText('Packet 1: sent at 0 ms, arrives at 40 ms (delay 40); starts the estimates: d̂ = 40, v̂ = 0. No history yet, so talkspurt 1 is played with the fixed 60 ms. Played at 60 ms: on time (20 ms in the buffer).');
  for (let i = 0; i < 4; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Packet 5: sent at 80 ms, arrives at 170 ms (delay 90); d̂ = 47.16, v̂ = 6.07. Played at 140 ms: late by 30 ms, so it is dropped.');
  for (let i = 0; i < 3; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Packet 8: sent at 240 ms, arrives at 295 ms (delay 55); d̂ = 48.25, v̂ = 5.351. New talkspurt: playout delay d̂ + K·v̂ = 69.66 ms. Played at 309.7 ms: on time (14.66 ms in the buffer).');
  await expect(page.getByTestId('po-table')).toContainText('309.7');
  await both(page, '/lab/playout two talkspurts', findings);

  await page.getByTestId('po-example-2').click();
  await expect(page.getByTestId('po-answer')).toHaveText('Fixed 100 ms: 10 of 15 packets late (66.67 %). Adaptive (u = 0.2, K = 4): 1 late (6.667 %), average playout delay 155.2 ms.');
  await both(page, '/lab/playout congestion', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('po-delays').fill('40 x');
  await expect(page.getByTestId('po-error')).toContainText('"x" is not a delay.');
  await expect(page.getByTestId('po-answer')).toContainText('Fixed 100 ms: 10 of 15 packets late');
  await page.getByTestId('po-delays').fill('40 60 | 50 50');
  await page.getByTestId('po-u').fill('0.5');
  await page.getByTestId('po-k').fill('2');
  await page.getByTestId('po-fixed').fill('50');
  await expect(page.getByTestId('po-error')).toHaveCount(0);
  await expect(page.getByTestId('po-answer')).toHaveText('Fixed 50 ms: 1 of 4 packets late (25 %). Adaptive (u = 0.5, K = 2): 1 late (25 %), average playout delay 52.5 ms.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=playout&seed=7');
  const set = practiceSet(7, 5, ['playout']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('VoIP playout delay');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
