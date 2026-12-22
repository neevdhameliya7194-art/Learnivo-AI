import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The microinstruction lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Microinstruction lab: horizontal and vertical widths, the none code, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('microinstruction');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 499');
  await page.getByTestId('lab-microinstruction').click();
  await expect(page).toHaveURL(/\/lab\/microinstr$/);

  await expect(page.getByTestId('mi-answer')).toHaveText('Horizontal: 36 bits per microinstruction (9216 bits of control memory). Vertical: 22 bits (5632 bits), saving 3584 bits.');
  await expect(page.getByTestId('mi-note-ALU')).toHaveText('ALU: 12 signals + 1 "none" code = 13 codes → ⌈log₂ 13⌉ = 4 bits.');
  await expect(page.getByTestId('mi-table')).toContainText('Total');
  await both(page, '/lab/microinstr four fields', findings);

  await page.getByTestId('mi-example-1').click();
  await expect(page.getByTestId('mi-answer')).toHaveText('Horizontal: 25 bits per microinstruction (25600 bits of control memory). Vertical: 17 bits (17408 bits), saving 8192 bits.');
  await expect(page.getByTestId('mi-note-A')).toHaveText('A: 8 signals = 8 codes → ⌈log₂ 8⌉ = 3 bits.');
  await page.getByTestId('mi-none-yes').click();
  await expect(page.getByTestId('mi-note-A')).toHaveText('A: 8 signals + 1 "none" code = 9 codes → ⌈log₂ 9⌉ = 4 bits.');
  await expect(page.getByTestId('mi-answer')).toHaveText('Horizontal: 25 bits per microinstruction (25600 bits of control memory). Vertical: 19 bits (19456 bits), saving 6144 bits.');
  await both(page, '/lab/microinstr powers of two', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('mi-words').fill('1');
  await expect(page.getByTestId('mi-error')).toContainText('Control memory words: a whole number from 2 to 65536.');
  await expect(page.getByTestId('mi-answer')).toContainText('Vertical: 19 bits');
  await page.getByTestId('mi-words').fill('64');
  await expect(page.getByTestId('mi-error')).toHaveCount(0);
  await expect(page.getByTestId('mi-answer')).toHaveText('Horizontal: 21 bits per microinstruction (1344 bits of control memory). Vertical: 15 bits (960 bits), saving 384 bits.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=micro&seed=7');
  const set = practiceSet(7, 5, ['micro']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Microinstruction width');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
