import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The flywheel lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Flywheel lab: energy round the cycle, ΔE, inertia, rim mass, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('flywheel');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 500');
  await page.getByTestId('lab-flywheel').click();
  await expect(page).toHaveURL(/\/lab\/flywheel$/);

  await expect(page.getByTestId('fw-answer')).toHaveText(
    'The energy is greatest at B and F (+600 J relative to A) and least at C (−400 J relative to A), so ΔE = 1000 J. With ω = 31.42 rad/s and Cs = 0.02, I = ΔE/(ω²·Cs) = 50.66 kg·m², and a rim of radius 1 m needs a mass of 50.66 kg. The speed swings between 297 and 303 rpm.',
  );
  await expect(page.getByTestId('fw-table')).toContainText('greatest');
  await expect(page.getByTestId('fw-working')).toContainText('31.42 rad/s');
  await both(page, '/lab/flywheel six areas', findings);

  await page.getByTestId('fw-example-2').click();
  await expect(page.getByTestId('fw-answer')).toHaveText(
    'The energy is greatest at E (+1260 J relative to A) and least at B (−90 J relative to A), so ΔE = 1350 J. With ω = 62.83 rad/s and Cs = 0.01, I = ΔE/(ω²·Cs) = 34.2 kg·m², and a rim of radius 0.5 m needs a mass of 136.8 kg. The speed swings between 597 and 603 rpm.',
  );
  await both(page, '/lab/flywheel engine', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('fw-areas').fill('+600 -500');
  await expect(page.getByTestId('fw-error')).toContainText('these areas add up to +100 J');
  await expect(page.getByTestId('fw-answer')).toContainText('ΔE = 1350 J');
  await page.getByTestId('fw-areas').fill('+500 -500');
  await page.getByTestId('fw-speed').fill('250');
  await page.getByTestId('fw-cs').fill('4');
  await page.getByTestId('fw-radius').fill('0.6');
  await expect(page.getByTestId('fw-error')).toHaveCount(0);
  await expect(page.getByTestId('fw-answer')).toHaveText(
    'The energy is greatest at B (+500 J relative to A) and least at A (0 J relative to A), so ΔE = 500 J. With ω = 26.18 rad/s and Cs = 0.04, I = ΔE/(ω²·Cs) = 18.24 kg·m², and a rim of radius 0.6 m needs a mass of 50.66 kg. The speed swings between 245 and 255 rpm.',
  );

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=flywheel&seed=7');
  const set = practiceSet(7, 5, ['flywheel']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Flywheel and turning moment');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
