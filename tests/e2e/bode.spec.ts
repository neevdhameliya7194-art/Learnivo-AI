import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Bode plot lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Bode plot lab: asymptotes, margins, repeated poles, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('bode');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 130');
  await page.getByTestId('lab-bode').click();
  await expect(page).toHaveURL(/\/lab\/bode$/);

  await expect(page.getByTestId('bd-answer')).toHaveText('Gain crossover 4.078 rad/s, phase margin 3.943°, gain margin 1.584 dB: closed loop stable.');
  await expect(page.getByTestId('bd-line').nth(2)).toHaveText('Corner at ω = 2 rad/s (pole): the slope goes from −20 to −40 dB/decade; asymptote 13.98 dB, exact 10.8 dB');
  await expect(page.getByTestId('bd-line').nth(6)).toHaveText('Phase crossover (phase = −180°) at ω = 4.472 rad/s, where |G| = −1.584 dB, so the gain margin = 1.584 dB');
  await expect(page.getByTestId('bd-corners')).toContainText('−13.98');
  await both(page, '/lab/bode type 1', findings);

  await page.getByTestId('bd-example-1').click();
  await expect(page.getByTestId('bd-answer')).toHaveText('Gain crossover 154 rad/s, phase margin 20.95°, gain margin infinite: closed loop stable.');
  await expect(page.getByTestId('bd-line').nth(2)).toHaveText('Corner at ω = 2 rad/s (zero): the slope goes from −20 to 0 dB/decade; asymptote 33.98 dB, exact 36.81 dB');
  await page.getByTestId('bd-example-3').click();
  await expect(page.getByTestId('bd-answer')).toHaveText('Gain crossover 1.387 rad/s, phase margin 17.37°, gain margin 4.082 dB: closed loop stable.');
  await expect(page.getByTestId('bd-line').nth(2)).toHaveText('Corner at ω = 1 rad/s (3 poles): the slope goes from 0 to −60 dB/decade; asymptote 13.98 dB, exact 4.949 dB');
  await both(page, '/lab/bode triple pole', findings);

  // Raising K to the Routh limit puts the loop on the edge of stability.
  await page.getByTestId('bd-example-0').click();
  await page.getByTestId('bd-k').fill('12');
  await expect(page.getByTestId('bd-answer')).toHaveText('Gain crossover 4.472 rad/s, phase margin 0°, gain margin 0 dB: closed loop on the edge of stability (marginally stable).');

  // Mistakes keep the last answer.
  await page.getByTestId('bd-n').fill('3');
  await expect(page.getByTestId('bd-error')).toContainText('Poles at the origin must be a whole number from 0 to 2.');
  await expect(page.getByTestId('bd-answer')).toContainText('Gain crossover 4.472 rad/s');
  await page.getByTestId('bd-n').fill('1');
  await expect(page.getByTestId('bd-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=bode&seed=7');
  const set = practiceSet(7, 5, ['bode']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Bode plot asymptotes and phase');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
