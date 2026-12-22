import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Kolmogorov–Smirnov lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Kolmogorov–Smirnov lab: empirical against model CDF, the largest gap, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('kolmogorov');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 540');
  await page.getByTestId('lab-kolmogorov–smirnov').click();
  await expect(page).toHaveURL(/\/lab\/kstest$/);

  await expect(page.getByTestId('ks-answer')).toHaveText('D = 0.19 at x = 0.61 (n = 10). It is below the critical value 0.4094 at α = 0.05, so do not reject: the data are consistent with U(0, 1) (p ≈ 0.8219).');
  await expect(page.getByTestId('lab-note')).toHaveText('x1 = 0.05: F(x) = 0.05. Above the curve: 1/10 − F = 0.05. Below it: F − 0/10 = 0.05.');
  for (let i = 0; i < 7; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('x8 = 0.61: F(x) = 0.61. Above the curve: 8/10 − F = 0.19. Below it: F − 7/10 = −0.09. This is where D is reached.');
  await expect(page.getByTestId('ks-dplus')).toHaveText('D+ = max(i/n − F(xᵢ)) = 0.19;  D− = max(F(xᵢ) − (i − 1)/n) = 0.05;  D = 0.19.');
  await both(page, '/lab/kstest uniform', findings);

  await page.getByTestId('ks-example-1').click();
  await expect(page.getByTestId('ks-answer')).toHaveText('D = 0.1321 at x = 57 (n = 20). It is below the critical value 0.2941 at α = 0.05, so do not reject: the data are consistent with N(60, 10²) (p ≈ 0.851).');
  await page.getByTestId('ks-example-2').click();
  await expect(page.getByTestId('ks-answer')).toHaveText('D = 0.5934 at x = 1.8 (n = 10). It is above the critical value 0.4094 at α = 0.05, so reject: the data do not fit Exp(λ = 0.5) (p ≈ 0.0008619).');
  await page.getByTestId('ks-alpha-0.01').click();
  await expect(page.getByTestId('ks-critical')).toHaveText('Critical value at α = 0.01: 0.4908. D is larger, so reject the model. p ≈ 0.0008619.');
  await both(page, '/lab/kstest exponential', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ks-p1').fill('0');
  await expect(page.getByTestId('ks-error')).toContainText('The rate λ must be more than 0.');
  await expect(page.getByTestId('ks-answer')).toContainText('D = 0.5934 at x = 1.8');
  await page.getByTestId('ks-p1').fill('0.4');
  await expect(page.getByTestId('ks-error')).toHaveCount(0);
  await expect(page.getByTestId('ks-answer')).toContainText('Exp(λ = 0.4)');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=kstest&seed=7');
  const set = practiceSet(7, 5, ['kstest']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Kolmogorov–Smirnov test');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
