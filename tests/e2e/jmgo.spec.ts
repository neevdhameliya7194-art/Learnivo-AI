import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The reliability growth lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Jelinski–Moranda and Goel–Okumoto lab: NTDS estimates, no growth, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('jelinski');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 522');
  await page.getByTestId('lab-jelinski–moranda').click();
  await expect(page).toHaveURL(/\/lab\/jmgo$/);

  await expect(page.getByTestId('rg-answer')).toHaveText('About 31.22 faults at the start (N), so about 5.216 are left; the next failure is expected after 27.99 time units.');
  await expect(page.getByTestId('rg-line').nth(1)).toHaveText('Growth test: Σ(i − 1)xᵢ / Σxᵢ = 4008/250 = 16.03, which must exceed (n − 1)/2 = 12.5.');
  await expect(page.getByTestId('rg-line').nth(3)).toHaveText('φ = n / (N·Σxᵢ − Σ(i − 1)xᵢ) = 26/(31.22 × 250 − 4008) = 0.006849 per fault per unit time.');
  await expect(page.getByTestId('rg-line').nth(5)).toHaveText('Reliability for a mission of 10: R = e^(−λt) = 0.6996.');
  await both(page, '/lab/jmgo jelinski-moranda', findings);

  await page.getByTestId('rg-model-go').click();
  await expect(page.getByTestId('rg-answer')).toHaveText('About 33.99 failures expected in all (a), so about 7.994 are still to come; the failure intensity is now 0.04628 per time unit.');
  await expect(page.getByTestId('rg-line').nth(2)).toHaveText('Solve n/b − Σtᵢ = n·T/(e^(bT) − 1), with T = 250, for b: b = 0.00579.');
  await expect(page.getByTestId('rg-line').nth(5)).toHaveText('Reliability for a mission of 10: R = e^(−[m(T + t) − m(T)]) = 0.6378.');
  await both(page, '/lab/jmgo goel-okumoto', findings);

  await page.getByTestId('rg-example-2').click();
  await expect(page.getByTestId('rg-answer')).toHaveText('About 11.6 faults at the start (N), so about 1.596 are left; the next failure is expected after 65.02 time units.');
  await expect(page.getByTestId('rg-line').nth(5)).toHaveText('Reliability for a mission of 20: R = e^(−λt) = 0.7352.');
  await page.getByTestId('rg-example-3').click();
  await expect(page.getByTestId('rg-answer')).toHaveText('No reliability growth: the times between failures do not lengthen enough (2.138 ≤ 2.5), so the Jelinski–Moranda estimate of N is infinite.');

  // Mistakes keep the last answer.
  await page.getByTestId('rg-gaps').fill('30 25 x');
  await expect(page.getByTestId('rg-error')).toContainText('"x" is not a time. Use positive numbers such as 7 or 12.5.');
  await expect(page.getByTestId('rg-answer')).toHaveText('No reliability growth: the times between failures do not lengthen enough (2.138 ≤ 2.5), so the Jelinski–Moranda estimate of N is infinite.');
  await page.getByTestId('rg-gaps').fill('7 11 8 10 15 22 20 25 28 35');
  await page.getByTestId('rg-mission').fill('0');
  await expect(page.getByTestId('rg-error')).toContainText('The mission time must be a number more than 0.');
  await page.getByTestId('rg-mission').fill('10');
  await expect(page.getByTestId('rg-error')).toHaveCount(0);
  await expect(page.getByTestId('rg-line').nth(5)).toHaveText('Reliability for a mission of 10: R = e^(−λt) = 0.8574.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=jmgo&seed=7');
  const set = practiceSet(7, 5, ['jmgo']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Jelinski–Moranda and Goel–Okumoto');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
