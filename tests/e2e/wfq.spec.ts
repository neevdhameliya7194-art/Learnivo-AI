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

test('fair queuing lab: tags, order, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('fair queuing');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 565');
  await page.getByTestId('lab-weighted').click();
  await expect(page).toHaveURL(/\/lab\/wfq$/);

  await expect(page.getByTestId('wq-answer')).toHaveText('Fair queuing sends B1, A1, B2, A2, A3. First come, first served would send A1, A2, A3, B1, B2. Mean delay: flow A 11.333 ms instead of 8, flow B 5 ms instead of 15.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('At 2 ms A1 has the smallest finish tag, 4, ahead of B2 (4), A2 (8), A3 (12). It is sent until 6 ms.');
  await both(page, '/lab/wfq two flows', findings);

  await page.getByTestId('wq-example-1').click();
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('wq-line').nth(5)).toHaveText('D3: arrives at 6 ms, when V = 4.5. S = 24, F = 24 + 12/1 = 36.');
  await page.getByTestId('wq-example-2').click();
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('wq-answer')).toContainText('Fair queuing sends B1, A1, C1, B2, C2, A2.');
  await both(page, '/lab/wfq late arrivals', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('wq-weights').fill('A 1 B 1');
  await expect(page.getByTestId('wq-error')).toHaveText('Line 4 uses flow C, which has no weight. Showing the last answer that worked.');
  await expect(page.getByTestId('wq-answer')).toContainText('Fair queuing sends B1, A1, C1, B2, C2, A2.');
  await page.getByTestId('wq-packets').fill('A 0 2\nB 10 2');
  await expect(page.getByTestId('wq-error')).toHaveCount(0);
  await expect(page.getByTestId('wq-answer')).toHaveText('Fair queuing sends A1, B1. First come, first served gives the same order here. Mean delay: flow A 2 ms, flow B 2 ms.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=wfq&seed=7');
  const set = practiceSet(7, 5, ['wfq']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Weighted fair queuing');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
