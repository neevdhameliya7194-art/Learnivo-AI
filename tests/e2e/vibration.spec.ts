import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The free vibration lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Free vibration lab: damping cases, logarithmic decrement, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('damper');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 248');
  await page.getByTestId('lab-free').click();
  await expect(page).toHaveURL(/\/lab\/vibration$/);

  await expect(page.getByTestId('vb-answer')).toHaveText('Underdamped (ζ = 0.1): ωn = 20 rad/s, ωd = 19.9 rad/s and the logarithmic decrement is 0.6315.');
  await expect(page.getByTestId('vb-steps')).toContainText('Logarithmic decrement δ = 2πζ/√(1 − ζ²) = 0.6315, so each peak is e^δ = 1.88 times the next. Starting amplitude 10.05 mm.');
  await expect(page.getByTestId('vb-table')).toContainText('fn (Hz)');
  await expect(page.getByTestId('vb-table')).toContainText('0.6315');
  await both(page, '/lab/vibration light damping', findings);

  await page.getByTestId('vb-example-1').click();
  await expect(page.getByTestId('vb-answer')).toHaveText('Undamped: it oscillates for ever at ωn = 10 rad/s (1.592 Hz) with amplitude 5 mm.');
  await page.getByTestId('vb-example-2').click();
  await expect(page.getByTestId('vb-answer')).toHaveText('Critically damped (ζ = 1): no oscillation; ωn = 10 rad/s and cc = 20 N·s/m.');
  await page.getByTestId('vb-example-3').click();
  await expect(page.getByTestId('vb-answer')).toHaveText('Overdamped (ζ = 2.5): no oscillation; ωn = 10 rad/s and cc = 20 N·s/m.');
  await expect(page.getByTestId('vb-steps')).toContainText('the roots s = ωn(−ζ ± √(ζ² − 1)) are −2.087 and −47.91 per second');
  await both(page, '/lab/vibration overdamped', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('vb-m').fill('0');
  await expect(page.getByTestId('vb-error')).toContainText('The mass must be a number above 0');
  await expect(page.getByTestId('vb-answer')).toContainText('Overdamped (ζ = 2.5)');
  await page.getByTestId('vb-m').fill('2');
  await page.getByTestId('vb-k').fill('800');
  await page.getByTestId('vb-c').fill('8');
  await expect(page.getByTestId('vb-error')).toHaveCount(0);
  await expect(page.getByTestId('vb-answer')).toHaveText('Underdamped (ζ = 0.1): ωn = 20 rad/s, ωd = 19.9 rad/s and the logarithmic decrement is 0.6315.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=vibration&seed=7');
  const set = practiceSet(7, 5, ['vibration']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Damped free vibration');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
