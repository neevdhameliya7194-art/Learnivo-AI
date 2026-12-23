import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The complex numbers lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Complex numbers lab: polar form, De Moivre, roots, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('moivre');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 570');
  await page.getByTestId('lab-complex').click();
  await expect(page).toHaveURL(/\/lab\/complexnum$/);

  await expect(page.getByTestId('cx-answer')).toHaveText('z = 3 + 4i: r = 5, θ = 53.13°. z^3 = −117 + 44i. Its cube roots lie on a circle of radius 1.71, starting at 1.629 + 0.5202i.');
  await expect(page.getByTestId('cx-steps')).toContainText('De Moivre: z^3 = 5^3 (cos 3θ + i sin 3θ) = 125(cos 159.4° + i sin 159.4°) = −117 + 44i.');
  await expect(page.getByTestId('cx-roots')).toHaveText('w0 = 1.629 + 0.5202i (17.71°); w1 = −1.265 + 1.151i (137.7°); w2 = −0.364 − 1.671i (257.7°)');
  await both(page, '/lab/complexnum 3 + 4i', findings);

  await page.getByTestId('cx-example-3').click();
  await expect(page.getByTestId('cx-answer')).toHaveText('z = −1: r = 1, θ = 180°. z^4 = 1. Its 4th roots lie on a circle of radius 1, starting at 0.7071 + 0.7071i.');
  await expect(page.getByTestId('cx-roots')).toContainText('w3 = 0.7071 − 0.7071i (315°)');
  await both(page, '/lab/complexnum roots of −1', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('cx-n').fill('13');
  await expect(page.getByTestId('cx-error')).toContainText('n must be a whole number from 1 to 12.');
  await expect(page.getByTestId('cx-answer')).toContainText('z = −1: r = 1');
  await page.getByTestId('cx-z').fill('1 − i');
  await page.getByTestId('cx-n').fill('2');
  await expect(page.getByTestId('cx-error')).toHaveCount(0);
  await expect(page.getByTestId('cx-answer')).toHaveText('z = 1 − i: r = 1.414, θ = −45°. z^2 = −2i. Its square roots lie on a circle of radius 1.189, starting at 1.099 − 0.4551i.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=complexnum&seed=7');
  const set = practiceSet(7, 5, ['complexnum']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Complex numbers and De Moivre');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
