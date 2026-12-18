import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The friction lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Friction lab: pulls up and down, self-locking, a given pull, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('repose');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 355');
  await page.getByTestId('lab-friction').click();
  await expect(page).toHaveURL(/\/lab\/friction$/);

  await expect(page.getByTestId('fr-answer')).toHaveText('φ = 14.04°. At α = 0°, 71.65 N starts it up the slope and 28.35 N stops it sliding down. Under P = 50 N it stays at rest.');
  await expect(page.getByTestId('fr-step-4')).toHaveText('5. The least pull to start it up acts at α = φ = 14.04° and is W sin(θ + φ) = 69.51 N.');
  await both(page, '/lab/friction along the slope', findings);

  await page.getByTestId('fr-example-2').click();
  await expect(page.getByTestId('fr-answer')).toHaveText('φ = 19.29°. At α = 0°, 119.4 N starts it up the slope and it is self-locking. Under P = 0 N it stays at rest.');
  await expect(page.getByTestId('fr-state')).toHaveText('With P = 0 N: N = 193.2 N, balance needs 51.76 N of friction up the slope, and up to μN = 67.61 N is available, so the block stays at rest.');
  await page.getByTestId('fr-example-3').click();
  await expect(page.getByTestId('fr-state')).toHaveText('With P = 40 N: N = 44.48 N, balance needs 21.89 N of friction up the slope, but only μN = 8.895 N is available, so the block slides down the slope.');
  await both(page, '/lab/friction steep', findings);
  await page.getByTestId('fr-example-1').click();
  await expect(page.getByTestId('fr-answer')).toHaveText('φ = 16.7°. At α = 20°, 333.2 N starts it up the slope and 90.03 N stops it sliding down.');

  // Mistakes keep the last answer.
  await page.getByTestId('fr-theta').fill('95');
  await expect(page.getByTestId('fr-error')).toHaveText('The slope angle θ is between 0° and 90°. Showing the last answer that worked.');
  await expect(page.getByTestId('fr-answer')).toContainText('333.2 N starts it up');
  await page.getByTestId('fr-theta').fill('30');
  await page.getByTestId('fr-w').fill('100');
  await page.getByTestId('fr-mu').fill('0.25');
  await page.getByTestId('fr-alpha').fill('0');
  await page.getByTestId('fr-p').fill('90');
  await expect(page.getByTestId('fr-error')).toHaveCount(0);
  await expect(page.getByTestId('fr-answer')).toHaveText('φ = 14.04°. At α = 0°, 71.65 N starts it up the slope and 28.35 N stops it sliding down. Under P = 90 N it slides up.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=friction&seed=7');
  const set = practiceSet(7, 5, ['friction']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Friction on an incline');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
