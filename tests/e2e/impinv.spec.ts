import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The impulse invariance lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Impulse invariance lab: partial fractions, H(z), samples, aliasing, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('invariance');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 554');
  await page.getByTestId('lab-impulse').click();
  await expect(page).toHaveURL(/\/lab\/impinv$/);

  await expect(page.getByTestId('ii-answer')).toHaveText('H(z) = (0.4651z⁻¹) / (1 − 0.5032z⁻¹ + 0.04979z⁻²). Every pole is inside the unit circle, so the digital filter is stable.');
  await expect(page.getByTestId('ii-line').nth(1)).toHaveText('Partial fractions: H(s) = 2/(s + 1) − 2/(s + 2)');
  await expect(page.getByTestId('ii-line').nth(2)).toHaveText('Impulse response: hₐ(t) = 2e^(−t) − 2e^(−2t) for t ≥ 0');
  await expect(page.getByTestId('ii-line').nth(7)).toHaveText('DC gain: analog H(0) = 1, digital H(z = 1) = 0.8509 (−14.91% off: impulse invariance copies the samples, not the gain)');
  await expect(page.getByTestId('ii-samples')).toHaveText('h[0…5] = 0, 0.4651, 0.234, 0.09462, 0.03596, 0.01339');
  await both(page, '/lab/impinv textbook', findings);

  // A shorter sampling period: poles move toward z = 1 and the DC gain gets closer.
  await page.getByTestId('ii-t').fill('0.5');
  await expect(page.getByTestId('ii-answer')).toHaveText('H(z) = (0.2387z⁻¹) / (1 − 0.9744z⁻¹ + 0.2231z⁻²). Every pole is inside the unit circle, so the digital filter is stable.');
  await expect(page.getByTestId('ii-line').nth(8)).toHaveText('No warping: Ω = 1 rad/s lands at ω = ΩT = 0.5 rad/sample (0.1592π); |Hₐ(jΩ)| = 0.6325, digital |H| = 0.6193 (−2.086% from aliasing)');

  await page.getByTestId('ii-example-1').click();
  await expect(page.getByTestId('ii-answer')).toHaveText('H(z) = (1 − 0.9458z⁻¹) / (1 − 1.892z⁻¹ + 0.9802z⁻²). Every pole is inside the unit circle, so the digital filter is stable.');
  await expect(page.getByTestId('ii-line').nth(2)).toHaveText('Impulse response: hₐ(t) = e^(−0.1t)·cos(3t) for t ≥ 0');
  await expect(page.getByTestId('ii-line').nth(6)).toHaveText('Digital poles z = e^(pT): 0.9458 ± 0.2926j; largest |z| = 0.99, so stable');
  await both(page, '/lab/impinv damped cosine', findings);
  // With the factor T the numerator is scaled by T = 0.1.
  await page.getByTestId('ii-scale-t').click();
  await expect(page.getByTestId('ii-answer')).toHaveText('H(z) = (0.1 − 0.09458z⁻¹) / (1 − 1.892z⁻¹ + 0.9802z⁻²). Every pole is inside the unit circle, so the digital filter is stable.');

  await page.getByTestId('ii-example-2').click();
  await expect(page.getByTestId('ii-line').nth(1)).toHaveText('Partial fractions: H(s) = 1/(s + 2)²');
  await expect(page.getByTestId('ii-line').nth(2)).toHaveText('Impulse response: hₐ(t) = t·e^(−2t) for t ≥ 0');
  await expect(page.getByTestId('ii-answer')).toHaveText('H(z) = (0.008187z⁻¹) / (1 − 1.637z⁻¹ + 0.6703z⁻²). Every pole is inside the unit circle, so the digital filter is stable.');

  // Mistakes keep the last answer.
  await page.getByTestId('ii-num').fill('1 2 3');
  await expect(page.getByTestId('ii-error')).toHaveText('Impulse invariance needs a strictly proper H(s): make the numerator order lower than the denominator order (otherwise hₐ(t) has an impulse at t = 0 that cannot be sampled). Showing the last answer that worked.');
  await expect(page.getByTestId('ii-answer')).toContainText('(0.008187z⁻¹)');
  await page.getByTestId('ii-num').fill('1');
  await page.getByTestId('ii-den').fill('1 −200');
  await expect(page.getByTestId('ii-error')).toHaveText('The pole at s = 200 with T = 0.1 gives e^(pT) above 20,000. Use a smaller T or a stable H(s). Showing the last answer that worked.');
  await page.getByTestId('ii-den').fill('1 4 4');
  await expect(page.getByTestId('ii-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=impinv&seed=7');
  const set = practiceSet(7, 5, ['impinv']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Impulse invariance');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
