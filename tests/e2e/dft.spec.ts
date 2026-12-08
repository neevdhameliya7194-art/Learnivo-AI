import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The DFT lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('DFT lab: DFT, zero padding, inverse, FFT butterflies, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-tag-signals-and-control').click();
  await page.getByTestId('lab-dft').click();
  await expect(page).toHaveURL(/\/lab\/dft$/);

  await expect(page.getByTestId('dft-answer')).toHaveText('X[k] = {10, −2 + 2j, −2, −2 − 2j}');
  await expect(page.getByTestId('dft-step')).toHaveCount(4);
  await expect(page.getByTestId('dft-step').nth(1)).toHaveText('X[1] = (1)(1) + (2)(−j) + (3)(−1) + (4)(j) = −2 + 2j');
  await expect(page.getByTestId('dft-note')).toContainText('complex conjugate');
  await both(page, '/lab/dft dft', findings);
  await page.getByTestId('dft-example-1').click();
  await expect(page.getByTestId('dft-answer')).toHaveText('X[k] = {2, 1 − j, 0, 1 + j}');
  await expect(page.getByTestId('dft-note').first()).toHaveText('x[n] has 2 values, so 2 zeros were added to make 4 points.');

  // Inverse: X = 4, 0, 0, 0 gives four ones.
  await page.getByTestId('dft-tab-idft').click();
  await page.getByTestId('dft-x').fill('4 0 0 0');
  await expect(page.getByTestId('dft-answer')).toHaveText('x[n] = {1, 1, 1, 1}');
  await both(page, '/lab/dft idft', findings);

  // FFT, and a mistake keeps the last answer.
  await page.getByTestId('dft-tab-fft').click();
  await page.getByTestId('dft-example-2').click();
  await expect(page.getByTestId('dft-answer')).toContainText('X[k] = {20, −5.828 − 2.414j, 0, ');
  await expect(page.getByTestId('fft-order')).toContainText('x[0], x[4], x[2], x[6], x[1], x[5], x[3], x[7]');
  await expect(page.getByTestId('fft-butterfly')).toHaveCount(12);
  await expect(page.getByTestId('dft-mults')).toHaveText('The FFT used 12 complex multiplications; the direct DFT needs 64.');
  await page.getByTestId('dft-n').fill('6');
  await expect(page.getByTestId('dft-error')).toContainText('The radix-2 FFT needs N to be 2, 4, 8 or 16.');
  await expect(page.getByTestId('fft-butterfly')).toHaveCount(12);
  await both(page, '/lab/dft fft', findings);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=dft&seed=8');
  const set = practiceSet(8, 5, ['dft']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('4-point DFT');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
