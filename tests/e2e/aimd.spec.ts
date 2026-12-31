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

test('AIMD lab: fair shares, the other three rules, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('multiplicative decrease');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 801');
  await page.getByTestId('lab-aimd').click();
  await expect(page).toHaveURL(/\/lab\/aimd$/);

  await expect(page.getByTestId('am-answer')).toHaveText('After 40 rounds the flows send 24.22 and 25.16 Mbps. Fairness went from 0.64 to 0.9996, where 1 means equal shares.');
  await expect(page.getByTestId('lab-note')).toHaveText('Start: 5 + 35 = 40 Mbps on a 50 Mbps link.');
  await expect(page.getByTestId('am-loss')).toHaveText('The flows were cut 5 times, first in round 4.');
  await expect(page.getByTestId('am-gap')).toHaveText('The gap between them went from 30 to 0.9375 Mbps.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Total was 40, not above 50, so both gain 2: 7 and 37.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('am-now')).toHaveText('Round 40: total 49.38 Mbps, gap 0.9375 Mbps, fairness 0.9996.');
  await both(page, '/lab/aimd aimd', findings);
  await page.getByTestId('am-rule-aiad').click();
  await expect(page.getByTestId('am-answer')).toHaveText('After 40 rounds the flows send 5 and 35 Mbps. Fairness went from 0.64 to 0.64, where 1 means equal shares.');
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/aimd aiad', findings);
  await page.getByTestId('am-rule-miad').click();
  await expect(page.getByTestId('am-why')).toContainText('the slower flow is pushed out');
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/aimd miad', findings);
  // Mistakes keep the last answer.
  await page.getByTestId('am-rule-aimd').click();
  await page.getByTestId('am-down').fill('1.5');
  await expect(page.getByTestId('am-error')).toHaveText('The cut factor is a number from 0.1 to 0.95. TCP uses 0.5. Showing the last answer that worked.');
  await expect(page.getByTestId('am-answer')).toContainText('24.22 and 25.16');
  await page.getByTestId('am-down').fill('0.5');
  await page.getByTestId('am-x').fill('20');
  await page.getByTestId('am-y').fill('20');
  await expect(page.getByTestId('am-error')).toHaveCount(0);
  await expect(page.getByTestId('am-gap')).toHaveText('The gap between them went from 0 to 0 Mbps.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=aimd&seed=7');
  const set = practiceSet(7, 5, ['aimd']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('AIMD and fair shares');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
