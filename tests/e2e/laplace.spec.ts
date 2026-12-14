import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The inverse Laplace lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Inverse Laplace lab: partial fractions, repeated and complex poles, value theorems, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('inverse laplace');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 259');
  await page.getByTestId('lab-inverse').click();
  await expect(page).toHaveURL(/\/lab\/laplace$/);

  await expect(page.getByTestId('la-f')).toHaveText('F(s) = (s + 3) / s(s + 1)(s + 2)');
  await expect(page.getByTestId('la-answer')).toHaveText('f(t) = 1.5 − 2e^(−t) + 0.5e^(−2t) for t ≥ 0.');
  await expect(page.getByTestId('la-initial')).toHaveText('Initial value f(0⁺) = lim sF(s) as s → ∞ = 0.');
  await expect(page.getByTestId('la-final')).toHaveText('Final value: lim sF(s) as s → 0 = 1.5, from the pole at s = 0.');
  await expect(page.getByTestId('lab-note')).toHaveText('Term 1: 1.5 / s → 1.5, from the pole at s = 0.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Term 2: −2 / (s + 1) → −2e^(−t), from the pole at s = −1.');
  await expect(page.getByTestId('la-table')).toContainText('0.5 / (s + 2)');
  await both(page, '/lab/laplace real poles', findings);

  await page.getByTestId('la-example-1').click();
  await expect(page.getByTestId('la-answer')).toHaveText('f(t) = −e^(−t) + t·e^(−t) + e^(−2t) for t ≥ 0.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Term 2: 1 / (s + 1)² → t·e^(−t), from the pole at s = −1 (power 2).');

  await page.getByTestId('la-example-2').click();
  await expect(page.getByTestId('la-answer')).toHaveText('f(t) = 0.6 + e^(−t)(−0.6 cos 2t + 0.2 sin 2t) for t ≥ 0.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Term 2: (−0.6s − 0.2) / (s² + 2s + 5) → e^(−t)(−0.6 cos 2t + 0.2 sin 2t), from the pole at s = −1 ± 2j.');
  await both(page, '/lab/laplace complex pair', findings);

  await page.getByTestId('la-example-3').click();
  await expect(page.getByTestId('la-answer')).toHaveText('f(t) = 0.3333e^(t) − 0.3333e^(−2t) for t ≥ 0.');
  await expect(page.getByTestId('la-final')).toHaveText('The final value theorem does not apply: a pole in the right half-plane makes f(t) grow without limit.');
  await expect(page.getByTestId('la-stable')).toContainText('A pole in the right half-plane');

  // Mistakes keep the last answer.
  await page.getByTestId('la-num').fill('1 3 5');
  await expect(page.getByTestId('la-error')).toContainText('The numerator (degree 2) must have a lower degree than the denominator (degree 2).');
  await expect(page.getByTestId('la-answer')).toHaveText('f(t) = 0.3333e^(t) − 0.3333e^(−2t) for t ≥ 0.');
  await page.getByTestId('la-poles').fill('-1, -3');
  await expect(page.getByTestId('la-error')).toContainText('must have a lower degree');
  await page.getByTestId('la-num').fill('1 3');
  await expect(page.getByTestId('la-error')).toHaveCount(0);
  await expect(page.getByTestId('la-answer')).toHaveText('f(t) = e^(−t) for t ≥ 0.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=laplace&seed=7');
  const set = practiceSet(7, 5, ['laplace']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Inverse Laplace by partial fractions');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
