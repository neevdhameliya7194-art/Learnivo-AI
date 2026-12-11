import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The memory chip lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Memory chip lab: chips, decoder, address map, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('decoder');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 132');
  await page.getByTestId('lab-memory').click();
  await expect(page).toHaveURL(/\/lab\/memchip$/);

  await expect(page.getByTestId('mc-answer')).toHaveText('32 chips (16 × 2), 14 address lines with a 4-to-16 decoder, 16 data lines.');
  await expect(page.getByTestId('mc-line').nth(3)).toHaveText('The other 4 lines (A13–A10) go to a 4-to-16 decoder; each output is the chip select of one bank');
  await expect(page.getByTestId('mc-map')).toContainText('0C00');
  await both(page, '/lab/memchip 16K', findings);

  await page.getByTestId('mc-example-2').click();
  await expect(page.getByTestId('mc-answer')).toHaveText('32 chips (8 × 4), 21 address lines with a 3-to-8 decoder, 32 data lines.');
  await expect(page.getByTestId('mc-map')).toContainText('1FFFFF');
  await page.getByTestId('mc-example-3').click();
  await expect(page.getByTestId('mc-line').nth(3)).toHaveText('One bank, so no decoder is needed: chip select can be tied to the memory request');
  await both(page, '/lab/memchip one bank', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('mc-memory').fill('12K × 8');
  await expect(page.getByTestId('mc-error')).toContainText('The number of words in the memory must be a power of 2');
  await expect(page.getByTestId('mc-answer')).toHaveText('2 chips (1 × 2), 12 address lines, 8 data lines.');
  await page.getByTestId('mc-memory').fill('8K × 8');
  await expect(page.getByTestId('mc-error')).toHaveCount(0);
  await expect(page.getByTestId('mc-answer')).toHaveText('4 chips (2 × 2), 13 address lines with a 1-to-2 decoder, 8 data lines.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=memchip&seed=7');
  const set = practiceSet(7, 5, ['memchip']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Memory chips and decoders');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
