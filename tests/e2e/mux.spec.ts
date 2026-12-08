import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The multiplexer lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('multiplexer lab: data variable choices, 8:1, four variables, don’t-cares, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('multiplexer');
  await page.getByTestId('lab-multiplexer').click();
  await expect(page).toHaveURL(/\/lab\/mux$/);

  await expect(page.getByTestId('mux-answer')).toHaveText('4:1 MUX: I0 = 0, I1 = 1, I2 = A, I3 = A′');
  await expect(page.getByTestId('mux-selects')).toHaveText('Select lines: B, C (most significant first). Data variable: A.');
  await expect(page.getByTestId('mux-step')).toHaveCount(6);
  await both(page, '/lab/mux A', findings);
  await page.getByTestId('mux-data-C').click();
  await expect(page.getByTestId('mux-answer')).toHaveText('4:1 MUX: I0 = C, I1 = C, I2 = C, I3 = C′');
  await page.getByTestId('mux-data-none').click();
  await expect(page.getByTestId('mux-answer')).toHaveText('8:1 MUX: I0 = 0, I1 = 1, I2 = 0, I3 = 1, I4 = 0, I5 = 1, I6 = 1, I7 = 0');
  await expect(page.getByTestId('mux-table')).toHaveCount(0);

  // Four variables with don't-cares on an 8:1 MUX.
  await page.getByTestId('mux-example-3').click();
  await page.getByTestId('mux-data-D').click();
  await expect(page.getByTestId('mux-answer')).toContainText('8:1 MUX: I0 = 1, I1 = 1, I2 = D′, ');
  await both(page, '/lab/mux four', findings);

  // A mistake keeps the last answer; fewer variables falls back to A.
  await page.getByTestId('mux-minterms').fill('1, 99');
  await expect(page.getByTestId('mux-error')).toContainText('99 is too large');
  await expect(page.getByTestId('mux-answer')).toContainText('8:1 MUX: I0 = 1, I1 = 1, I2 = D′, ');
  await page.getByTestId('mux-dontcares').fill('');
  await page.getByTestId('mux-minterms').fill('1, 2');
  await page.getByTestId('mux-vars-2').click();
  await expect(page.getByTestId('mux-answer')).toHaveText('2:1 MUX: I0 = A, I1 = A′');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=mux&seed=9');
  const set = practiceSet(9, 5, ['mux']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Multiplexer data inputs');
    // Typed with a plain apostrophe, as on a phone keyboard.
    await page.getByTestId('practice-answer').fill(q.answer.replace(/′/g, "'").toLowerCase());
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
