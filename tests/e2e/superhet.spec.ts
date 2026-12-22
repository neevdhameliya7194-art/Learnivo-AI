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

test('Superheterodyne lab: image frequency, rejection, oscillator range, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('superheterodyne');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 535');
  await page.getByTestId('lab-superheterodyne').click();
  await expect(page).toHaveURL(/\/lab\/superhet$/);

  await expect(page.getByTestId('sh-answer')).toHaveText('Tuned to 1000 kHz, the oscillator runs at 1455 kHz and the image is at 1910 kHz, rejected by 42.84 dB.');
  await expect(page.getByTestId('sh-line').nth(2)).toHaveText('ρ = |f_i/f_s − f_s/f_i| = 1.386, so one tuned circuit rejects the image √(1 + Q²ρ²) = 138.6 times.');
  await expect(page.getByTestId('sh-line').nth(4)).toContainText('from 995 to 2055 kHz, a ratio of 2.065. Its capacitor must change by that ratio squared, 4.266 to 1.');
  await both(page, '/lab/superhet am', findings);

  await page.getByTestId('sh-example-2').click();
  await expect(page.getByTestId('sh-answer')).toContainText('the image is at 25.91 MHz');
  await expect(page.getByTestId('sh-line').nth(5)).toContainText('so some stations are images of others. This image is one of them.');
  await both(page, '/lab/superhet short wave', findings);
  await page.getByTestId('sh-example-1').click();
  await page.getByTestId('sh-below').click();
  await expect(page.getByTestId('sh-answer')).toContainText('the oscillator runs at 89.3 MHz and the image is at 78.6 MHz');

  // Mistakes keep the last answer.
  await page.getByTestId('sh-station').fill('120');
  await expect(page.getByTestId('sh-error')).toHaveText('The station must lie inside the band, from 88 to 108 MHz. Showing the last answer that worked.');
  await expect(page.getByTestId('sh-answer')).toContainText('Tuned to 100 MHz');
  await page.getByTestId('sh-station').fill('90');
  await expect(page.getByTestId('sh-error')).toHaveCount(0);
  await expect(page.getByTestId('sh-answer')).toContainText('Tuned to 90 MHz, the oscillator runs at 79.3 MHz');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=superhet&seed=7');
  const set = practiceSet(7, 5, ['superhet']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Superheterodyne receiver');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
