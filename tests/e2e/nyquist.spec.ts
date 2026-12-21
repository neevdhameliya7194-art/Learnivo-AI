import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Nyquist lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Nyquist lab: margins, encirclements, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('encirclement');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 458');
  await page.getByTestId('lab-nyquist').click();
  await expect(page).toHaveURL(/\/lab\/nyquist$/);

  await expect(page.getByTestId('nq-answer')).toHaveText('Stable: GM = 3 (9.542 dB), PM = 32.61°; −1 is not encircled.');
  await expect(page.getByTestId('nq-line').nth(0)).toHaveText('G(s)H(s) = 1/(s(1 + s)(1 + 0.5s)): open-loop poles: one pole at the origin, s = −1, s = −2; none in the right half-plane, so P = 0');
  await expect(page.getByTestId('nq-line').nth(2)).toHaveText('Phase crossover: φ = −180° at ω = 1.414 rad/s, where |G| = 0.3333, so the plot cuts the negative real axis at −0.3333');
  await both(page, '/lab/nyquist stable', findings);

  await page.getByTestId('nq-example-1').click();
  await expect(page.getByTestId('nq-answer')).toHaveText('Unstable: 2 closed-loop poles in the right half-plane (N = 2); GM = 0.6.');
  await expect(page.getByTestId('nq-line').nth(5)).toHaveText('Nyquist criterion: N = 2 clockwise encirclements of −1 + j0 and P = 0, so Z = N + P = 2 closed-loop poles in the right half-plane: unstable');
  await both(page, '/lab/nyquist unstable', findings);

  await page.getByTestId('nq-example-2').click();
  await expect(page.getByTestId('nq-answer')).toHaveText('Stable: GM = 2 (6.021 dB), PM = 27.14°; −1 is not encircled.');
  await expect(page.getByTestId('nq-line').nth(3)).toHaveText('Gain margin = 1/0.5 = 2 (6.021 dB); the loop is on the edge of stability at K = 4 × 2 = 8');

  await page.getByTestId('nq-example-3').click();
  await expect(page.getByTestId('nq-answer')).toHaveText('Stable: GM unlimited, PM = 45.18°; −1 is not encircled.');

  // Mistakes keep the last answer.
  await page.getByTestId('nq-type').fill('3');
  await expect(page.getByTestId('nq-error')).toContainText('The type (poles at the origin) must be 0, 1 or 2.');
  await expect(page.getByTestId('nq-answer')).toHaveText('Stable: GM unlimited, PM = 45.18°; −1 is not encircled.');
  await page.getByTestId('nq-type').fill('2');
  await page.getByTestId('nq-ts').fill('1');
  await expect(page.getByTestId('nq-error')).toHaveCount(0);
  await expect(page.getByTestId('nq-answer')).toHaveText('Unstable: 2 closed-loop poles in the right half-plane (N = 2); PM = −64.34°.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=nyquist&seed=7');
  const set = practiceSet(7, 5, ['nyquist']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Nyquist stability');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
