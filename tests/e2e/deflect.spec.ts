import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The beam deflection lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Deflection of beams lab: simple, cantilever, overhang, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('elastic curve');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 564');
  await page.getByTestId('lab-deflection').click();
  await expect(page).toHaveURL(/\/lab\/deflect$/);

  await expect(page.getByTestId('df-answer')).toHaveText('Largest deflection 2.25 mm downward at x = 3 m (EI = 20000 kN·m²).');
  await expect(page.getByTestId('df-line').nth(4)).toHaveText('Slope at x = 0: −1.125 × 10⁻³ rad; at x = 6 m: 1.125 × 10⁻³ rad');
  await both(page, '/lab/deflect central load', findings);

  await page.getByTestId('df-example-2').click();
  await expect(page.getByTestId('df-answer')).toHaveText('Largest deflection 6.525 mm downward at x = 3 m (EI = 20000 kN·m²).');
  await expect(page.getByTestId('df-line').nth(2)).toHaveText("EI·y'' = M(x); integrate twice, with the constants from the fixed end at x = 0: y = 0 and slope = 0 there");
  await page.getByTestId('df-example-3').click();
  await expect(page.getByTestId('df-answer')).toHaveText('Largest deflection 5.333 mm downward at x = 8 m (EI = 20000 kN·m²).');
  await expect(page.getByTestId('df-line').nth(5)).toHaveText('Part of the beam rises: up to 2.309 mm at x = 3.464 m');
  await both(page, '/lab/deflect overhang', findings);
  await page.getByTestId('df-example-4').click();
  await expect(page.getByTestId('df-answer')).toHaveText('Largest deflection 15.15 mm downward at x = 2 m (EI = 440 kN·m²).');
  await expect(page.getByTestId('df-line').nth(5)).toHaveText('Largest deflection ÷ span = 1 / 264 (a common limit for floors is 1/360 of the span)');

  // Mistakes keep the last answer.
  await page.getByTestId('df-example-0').click();
  await page.getByTestId('df-i').fill('0');
  await expect(page.getByTestId('df-error')).toHaveText('I must be above 0 (in 10⁶ mm⁴; for example 100 for a medium steel section). Showing the last answer that worked.');
  await expect(page.getByTestId('df-answer')).toHaveText('Largest deflection 2.25 mm downward at x = 3 m (EI = 20000 kN·m²).');
  await page.getByTestId('df-i').fill('50');
  await expect(page.getByTestId('df-error')).toHaveCount(0);
  await expect(page.getByTestId('df-answer')).toHaveText('Largest deflection 4.5 mm downward at x = 3 m (EI = 10000 kN·m²).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=deflect&seed=7');
  const set = practiceSet(7, 5, ['deflect']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Beam deflection');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
