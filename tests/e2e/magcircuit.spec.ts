import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The magnetic circuit lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Magnetic circuit lab: reluctance, MMF, flux from a current, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('reluctance');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 386');
  await page.getByTestId('lab-magnetic').click();
  await expect(page).toHaveURL(/\/lab\/magcircuit$/);

  const FIRST = 'MMF 1114 A·t: 2.228 A in 500 turns drives 0.5 mWb. The gap takes the largest share of the MMF, 71.43%.';
  await expect(page.getByTestId('mc-answer')).toHaveText(FIRST);
  await expect(page.getByTestId('mc-line').nth(1)).toHaveText('gap: S = l ÷ (μ₀ μr A) = 0.001 ÷ (4π×10⁻⁷ × 1 × 0.0005) = 1592000 A·t/Wb');
  await expect(page.getByTestId('mc-line').nth(6)).toHaveText('Inductance L = N² ÷ ΣS = 500² ÷ 2228000 = 112.2 mH');
  await both(page, '/lab/magcircuit ring', findings);

  await page.getByTestId('mc-example-1').click();
  await expect(page.getByTestId('mc-answer')).toHaveText('Flux 0.1601 mWb from 300 A·t (200 turns × 1.5 A). The gap takes the largest share of the MMF, 53.1%.');
  await expect(page.getByTestId('mc-line').nth(6)).toHaveText('silicon: B = Φ ÷ A = 0.2669 T, H = B ÷ (μ₀ μr) = 106.2 A·t/m, drop H·l = 21.24 A·t (7.08%)');
  await both(page, '/lab/magcircuit three parts', findings);
  await page.getByTestId('mc-example-2').click();
  await expect(page.getByTestId('mc-answer')).toHaveText('Flux 0.1608 mWb from 200 A·t (400 turns × 0.5 A).');
  await page.getByTestId('mc-mode-flux').click();
  await expect(page.getByTestId('mc-answer')).toHaveText('MMF 621.7 A·t: 1.554 A in 400 turns drives 0.5 mWb.');

  // Mistakes keep the last answer.
  await page.getByTestId('mc-parts').fill('core 50 x 800');
  await expect(page.getByTestId('mc-error')).toContainText('Line 1: "x" is not a number.');
  await expect(page.getByTestId('mc-answer')).toHaveText('MMF 621.7 A·t: 1.554 A in 400 turns drives 0.5 mWb.');
  await page.getByTestId('mc-parts').fill('iron 40 5 1000\ngap 0.1 5 1');
  await page.getByTestId('mc-turns').fill('500');
  await expect(page.getByTestId('mc-error')).toHaveCount(0);
  await expect(page.getByTestId('mc-answer')).toHaveText(FIRST);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=magcircuit&seed=7');
  const set = practiceSet(7, 5, ['magcircuit']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Magnetic circuits');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
