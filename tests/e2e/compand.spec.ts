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

test('Companding lab: μ-law, A-law, few bits, SNR, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('companding');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 578');
  await page.getByTestId('lab-companding').click();
  await expect(page).toHaveURL(/\/lab\/compand$/);

  await expect(page.getByTestId('cmp-answer')).toHaveText('8-bit μ-law PCM rebuilds 0.05 V as 0.05077 V; equal steps would give 0.05859 V.');
  await expect(page.getByTestId('cmp-line').nth(4)).toHaveText('Sine 40 dB below full load: SNR 34.0 dB with companding, 9.3 dB without. At full load: 37.4 dB against 49.8 dB.');
  await expect(page.getByTestId('cmp-line').nth(5)).toHaveText('For very small signals the steps are 45.99 times finer, a gain of 20 log₁₀ 45.99 = 33.25 dB, as good as 5.5 more bits.');
  await both(page, '/lab/compand mu', findings);

  await page.getByTestId('cmp-example-1').click();
  await expect(page.getByTestId('cmp-answer')).toHaveText('8-bit A-law PCM rebuilds 0.05 V as 0.05003 V; equal steps would give 0.05859 V.');
  await page.getByTestId('cmp-example-3').click();
  await expect(page.getByTestId('cmp-answer')).toHaveText('4-bit μ-law PCM rebuilds −0.6 V as −0.706 V; equal steps would give −0.5625 V.');
  await expect(page.getByTestId('cmp-line').nth(4)).toContainText('−18.0 dB without');
  await both(page, '/lab/compand 4 bits', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('cmp-sample').fill('2');
  await expect(page.getByTestId('cmp-error')).toHaveText('The sample must lie between −1 and 1 V, or it would be clipped. Showing the last answer that worked.');
  await expect(page.getByTestId('cmp-answer')).toHaveText('4-bit μ-law PCM rebuilds −0.6 V as −0.706 V; equal steps would give −0.5625 V.');
  await page.getByTestId('cmp-law-a').click();
  await page.getByTestId('cmp-sample').fill('0.5');
  await expect(page.getByTestId('cmp-error')).toHaveCount(0);
  await expect(page.getByTestId('cmp-line').nth(5)).toContainText('= 24.09 dB, as good as 4.0 more bits.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=compand&seed=7');
  const set = practiceSet(7, 5, ['compand']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Companding');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
