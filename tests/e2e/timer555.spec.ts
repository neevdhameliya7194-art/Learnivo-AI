import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The 555 timer lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('555 timer lab: astable, diode, monostable, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('monostable');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 526');
  await page.getByTestId('lab-555').click();
  await expect(page).toHaveURL(/\/lab\/timer555$/);

  await expect(page.getByTestId('t5-answer')).toHaveText('f = 0.9881 Hz: high for 540.7 ms, low for 471.3 ms, duty cycle 53.42%.');
  await expect(page.getByTestId('t5-line-2')).toHaveText('T = t_high + t_low = 1.012 s, so f = 1/T = 0.9881 Hz (= 1.44 / ((R1 + 2R2) C)).');
  await both(page, '/lab/timer555 astable', findings);

  await page.getByTestId('t5-mode-diode').click();
  await expect(page.getByTestId('t5-answer')).toHaveText('f = 1.85 Hz: high for 69.31 ms, low for 471.3 ms, duty cycle 12.82%.');
  await expect(page.getByTestId('t5-line-4')).toHaveText('The first high time starts from 0 V, not Vcc/3: R1 C ln 3 = 109.9 ms.');

  await page.getByTestId('t5-example-1').click();
  await expect(page.getByTestId('t5-answer')).toHaveText('f = 437.2 Hz: high for 1.178 ms, low for 1.109 ms, duty cycle 51.52%.');
  await page.getByTestId('t5-example-3').click();
  await expect(page.getByTestId('t5-r2')).toHaveCount(0);
  await expect(page.getByTestId('t5-answer')).toHaveText('Each trigger gives one high pulse of T = 1.1RC = 109.9 ms.');
  await expect(page.getByTestId('t5-line-1')).toHaveText('C charges from 0 towards 12 V and the pulse ends when it reaches 2Vcc/3 = 8 V.');
  await both(page, '/lab/timer555 monostable', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('t5-vcc').fill('20');
  await expect(page.getByTestId('t5-error')).toHaveText('The supply must be from 4.5 to 16 V, the range of a standard 555. Showing the last answer that worked.');
  await expect(page.getByTestId('t5-answer')).toHaveText('Each trigger gives one high pulse of T = 1.1RC = 109.9 ms.');
  await page.getByTestId('t5-vcc').fill('9');
  await page.getByTestId('t5-c').fill('10');
  await expect(page.getByTestId('t5-error')).toHaveCount(0);
  await expect(page.getByTestId('t5-answer')).toHaveText('Each trigger gives one high pulse of T = 1.1RC = 1.099 s.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=timer555&seed=7');
  const set = practiceSet(7, 5, ['timer555']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('555 timer');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
