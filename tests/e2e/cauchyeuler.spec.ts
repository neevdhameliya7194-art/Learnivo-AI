import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// This lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Cauchy–Euler lab: three kinds of roots, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('cauchy');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 786');
  await page.getByTestId('lab-cauchy–euler').click();
  await expect(page).toHaveURL(/\/lab\/cauchyeuler$/);

  await expect(page.getByTestId('ce-answer')).toHaveText('y = 0.5·x^4 + 0.5·x^(−1), so y(2) = 8.25.');
  await expect(page.getByTestId('ce-w1')).toHaveText('1. Put y = x^m. Then x²y″ = m(m − 1)x^m and xy′ = m·x^m, so m² − 3m − 4 = 0.');
  await both(page, '/lab/cauchyeuler real', findings);
  await page.getByTestId('ce-example-1').click();
  await expect(page.getByTestId('ce-answer')).toHaveText('y = x^2·(1 − 2·ln x), so y(2) = −1.545.');
  await both(page, '/lab/cauchyeuler double', findings);
  await page.getByTestId('ce-example-3').click();
  await expect(page.getByTestId('ce-w3')).toHaveText('3. General solution: y = x^(−0.5)·(C₁·cos(3 ln x) + C₂·sin(3 ln x)).');
  await both(page, '/lab/cauchyeuler complex', findings);
  // Mistakes keep the last answer.
  await page.getByTestId('ce-x').fill('0');
  await expect(page.getByTestId('ce-error')).toHaveText('x is a number from 0.1 to 50. The equation has no ordinary solution through x = 0. Showing the last answer that worked.');
  await expect(page.getByTestId('ce-answer')).toContainText('y(20) = −0.1552');
  await page.getByTestId('ce-x').fill('1');
  await expect(page.getByTestId('ce-error')).toHaveCount(0);
  await expect(page.getByTestId('ce-answer')).toContainText('so y(1) = 1.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=cauchyeuler&seed=7');
  const set = practiceSet(7, 5, ['cauchyeuler']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Cauchy–Euler equations');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
