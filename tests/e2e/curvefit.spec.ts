import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The curve fitting lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('curve fitting lab: line, parabola, exponential and power fits, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('least squares');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 2 of 366');
  await page.getByTestId('lab-curve').click();
  await expect(page).toHaveURL(/\/lab\/curvefit$/);

  const answer = page.getByTestId('cf-answer');
  const steps = page.getByTestId('cf-step');
  await expect(answer).toHaveText('Best straight line: y = 2.2 + 0.6x (R² = 0.6); y(6) ≈ 5.8');
  await expect(page.getByTestId('cf-normal').nth(1)).toHaveText('Σxy = aΣx + bΣx²:  66 = 15a + 55b');
  await expect(steps.nth(0)).toHaveText('b = (nΣxy − ΣxΣy) / (nΣx² − (Σx)²) = (5 × 66 − 15 × 20) / (5 × 55 − 15²) = 0.6.');
  await expect(steps.nth(3)).toHaveText('At x = 6: ŷ = 5.8 (outside the data, so an extrapolation: trust it less).');
  await both(page, '/lab/curvefit line', findings);

  await page.getByTestId('cf-example-1').click();
  await expect(answer).toHaveText('Best parabola: y = 1.42 − 1.07x + 0.55x² (R² = 0.9148)');
  await expect(page.getByTestId('cf-normal').nth(2)).toHaveText('Σx²y = aΣx² + bΣx³ + cΣx⁴:  130.3 = 30a + 100b + 354c');
  await page.getByTestId('cf-example-2').click();
  await expect(answer).toHaveText('Best exponential curve: y = 32.29·e^(0.3529x) (R² = 0.9997); y(7) ≈ 381.9');
  await expect(steps.nth(3)).toHaveText('a = e^A = e^3.475 = 32.29.');
  await both(page, '/lab/curvefit exponential', findings);
  await page.getByTestId('cf-example-3').click();
  await expect(answer).toHaveText('Best power curve: y = 10.04·x^−1.502 (R² = 0.9999)');
  await expect(steps.nth(2)).toHaveText('A = (ΣY − bΣX) / n = (4.343 − (−1.502) × 4.787) / 5 = 2.306.');

  // Switching the model refits the same data.
  await page.getByTestId('cf-model-line').click();
  await expect(answer).toHaveText(/^Best straight line: y = /);
  await both(page, '/lab/curvefit power data as a line', findings);

  // Mistakes keep the last answer.
  const kept = await answer.textContent();
  await page.getByTestId('cf-y').fill('10 3.6 1.9 1.25');
  await expect(page.getByTestId('cf-error')).toHaveText('There are 5 x values but 4 y values; give one y for every x. Showing the last answer that worked.');
  await expect(answer).toHaveText(kept!);
  await page.getByTestId('cf-model-exp').click();
  await page.getByTestId('cf-y').fill('10 3.6 0 1.25 0.9');
  await expect(page.getByTestId('cf-error')).toHaveText('An exponential curve takes ln y, so every y must be greater than 0. Showing the last answer that worked.');
  await page.getByTestId('cf-y').fill('10 3.6 1.9 1.25 0.9');
  await expect(page.getByTestId('cf-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=curvefit&seed=7');
  const set = practiceSet(7, 5, ['curvefit']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Least-squares curve fitting');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
