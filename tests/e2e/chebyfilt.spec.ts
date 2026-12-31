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

test('Chebyshev filter lab: order, ripple, Butterworth, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('equiripple');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 817');
  await page.getByTestId('lab-equiripple').click();
  await expect(page).toHaveURL(/\/lab\/chebyfilt$/);

  await expect(page.getByTestId('cf-answer')).toHaveText('A Chebyshev filter of order 5 is enough: it loses 45.31 dB at 2 kHz, where 40 dB is needed. A Butterworth filter would need order 8.');
  await expect(page.getByTestId('cf-w3')).toHaveText('3. Chebyshev: n ≥ acosh M ÷ acosh 2 = 4.536, so n = 5.');
  await expect(page.getByTestId('cf-compare')).toHaveText('At 2 kHz the Chebyshev filter loses 45.31 dB and a Butterworth filter of the same order 24.25 dB.');
  await expect(page.getByTestId('cf-poles')).toContainText('−0.2895');
  await both(page, '/lab/chebyfilt whole', findings);
  await page.getByTestId('cf-zoom').click();
  await both(page, '/lab/chebyfilt zoom', findings);
  await page.getByTestId('cf-whole').click();
  await page.getByTestId('cf-example-2').click();
  await expect(page.getByTestId('cf-answer')).toContainText('of order 11 is enough');
  await both(page, '/lab/chebyfilt steep', findings);
  await page.getByTestId('cf-example-3').click();
  await expect(page.getByTestId('cf-answer')).toContainText('A Butterworth filter needs the same order.');
  // Mistakes keep the last answer.
  await page.getByTestId('cf-fs').fill('0.5');
  await expect(page.getByTestId('cf-error')).toHaveText('The stopband edge must be above the passband edge, and at most 100 times it. Showing the last answer that worked.');
  await expect(page.getByTestId('cf-answer')).toContainText('of order 3 is enough');
  await page.getByTestId('cf-fs').fill('8');
  await expect(page.getByTestId('cf-error')).toHaveCount(0);
  await expect(page.getByTestId('cf-answer')).toContainText('of order 2 is enough');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=chebyfilt&seed=7');
  const set = practiceSet(7, 5, ['chebyfilt']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Chebyshev filter order');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
