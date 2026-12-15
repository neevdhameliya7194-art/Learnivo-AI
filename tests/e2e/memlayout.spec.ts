import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The memory layout lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Memory layout lab: struct padding, smallest order, byte order, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('endian');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 295');
  await page.getByTestId('lab-memory').click();
  await expect(page).toHaveURL(/\/lab\/memlayout$/);

  await expect(page.getByTestId('ml-answer')).toHaveText('The struct takes 12 bytes (7 of data and 5 of padding), aligned to 4; ordered largest first it would take 8. 0x12345678 at 0x1000 is stored 78 56 34 12 in little endian and 12 34 56 78 in big endian.');
  await expect(page.getByTestId('ml-best')).toHaveText('Largest alignment first: b, c, a → 8 bytes.');
  await expect(page.getByTestId('ml-bytes')).toContainText('0x1003');
  await both(page, '/lab/memlayout char int short', findings);

  await page.getByTestId('ml-example-1').click();
  await expect(page.getByTestId('ml-answer')).toHaveText('The struct takes 24 bytes (13 of data and 11 of padding), aligned to 8; ordered largest first it would take 16. 0xABCD at 0x100 is stored CD AB in little endian and AB CD in big endian.');
  await page.getByTestId('ml-example-2').click();
  await expect(page.getByTestId('ml-answer')).toHaveText('The struct takes 16 bytes (13 of data and 3 of padding), aligned to 8; its fields are already largest first. 0x0102030405060708 at 0x2000 is stored 08 07 06 05 04 03 02 01 in little endian and 01 02 03 04 05 06 07 08 in big endian.');
  await both(page, '/lab/memlayout eight bytes', findings);
  await page.getByTestId('ml-example-3').click();
  await expect(page.getByTestId('ml-answer')).toHaveText('The struct takes 24 bytes (15 of data and 9 of padding), aligned to 8; ordered largest first it would take 16. 0xCAFE at 0x7FF0 is stored FE CA in little endian and CA FE in big endian.');
  await expect(page.getByTestId('ml-offsets')).toContainText('char[5] name');

  // Mistakes keep the last answer.
  await page.getByTestId('ml-fields').fill('long double x');
  await expect(page.getByTestId('ml-error')).toContainText('long double differs between compilers; use double.');
  await expect(page.getByTestId('ml-answer')).toContainText('0xCAFE at 0x7FF0');
  await page.getByTestId('ml-fields').fill('short s; char c');
  await page.getByTestId('ml-value').fill('0x12345678');
  await page.getByTestId('ml-base').fill('0x1000');
  await expect(page.getByTestId('ml-error')).toHaveCount(0);
  await expect(page.getByTestId('ml-answer')).toHaveText('The struct takes 4 bytes (3 of data and 1 of padding), aligned to 2; its fields are already largest first. 0x12345678 at 0x1000 is stored 78 56 34 12 in little endian and 12 34 56 78 in big endian.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=memlayout&seed=7');
  const set = practiceSet(7, 5, ['memlayout']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Struct padding and byte order');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
