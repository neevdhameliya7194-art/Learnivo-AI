import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The external sort lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('External sort lab: runs of my keys, a big file, passes, cost, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('external merge sort');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 501');
  await page.getByTestId('lab-external').click();
  await expect(page).toHaveURL(/\/lab\/extsort$/);

  await expect(page.getByTestId('es-answer')).toHaveText('9 pages with 3 buffer pages: 3 runs after pass 0, 3 passes in all, 54 page I/Os.');
  await expect(page.getByTestId('es-pass')).toHaveText('After pass 0: 3 runs of 3, 3, 3 pages.');
  await expect(page.getByTestId('lab-note')).toHaveText('Pass 0: read 3 pages at a time, sort them in memory and write 3 sorted runs of 3 pages each: ⌈9 / 3⌉ = 3.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('es-pass')).toHaveText('After pass 1: 2 runs of 6, 3 pages.');
  await expect(page.getByTestId('lab-note')).toHaveText('Pass 1: merge up to 2 runs at a time (2 input buffers and 1 output buffer): 3 runs → 2 runs: ⌈3 / 2⌉ = 2; the last merge takes only 1.');
  await expect(page.getByTestId('es-step-0')).toHaveText('Passes = 1 + ⌈log₂ ⌈N / B⌉⌉ = 1 + 2 = 3.');
  await expect(page.getByTestId('es-step-1')).toHaveText('Every pass reads and writes all 9 pages: cost = 2 × 9 × 3 = 54 page I/Os.');
  await expect(page.getByTestId('es-sorted')).toHaveText('Sorted: 2 5 7 9 12 17 20 23 31 38 44 48 55 61 66 70 89 94');
  await both(page, '/lab/extsort my keys', findings);

  await page.getByTestId('es-buffers').fill('4');
  await expect(page.getByTestId('es-answer')).toHaveText('9 pages with 4 buffer pages: 3 runs after pass 0, 2 passes in all, 36 page I/Os.');

  await page.getByTestId('es-example-1').click();
  await expect(page.getByTestId('es-answer')).toHaveText('108 pages with 5 buffer pages: 22 runs after pass 0, 4 passes in all, 864 page I/Os.');
  await expect(page.getByTestId('es-pass')).toHaveText('After pass 0: 22 runs.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('es-pass')).toHaveText('After pass 1: 6 runs of 20, 20, 20, 20, 20, 8 pages.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('es-pass')).toHaveText('After pass 2: 2 runs of 80, 28 pages.');
  await expect(page.getByTestId('es-step-2')).toHaveText('With 5 buffer pages, files of up to B(B − 1) = 20 pages sort in two passes.');
  await both(page, '/lab/extsort big file', findings);

  await page.getByTestId('es-example-2').click();
  await expect(page.getByTestId('es-answer')).toHaveText('1,000,000 pages with 1,000 buffer pages: 1,000 runs after pass 0, 3 passes in all, 6,000,000 page I/Os.');
  await page.getByTestId('es-pages').fill('999000');
  await expect(page.getByTestId('es-answer')).toHaveText('999,000 pages with 1,000 buffer pages: 999 runs after pass 0, 2 passes in all, 3,996,000 page I/Os.');

  // Mistakes keep the last answer.
  await page.getByTestId('es-buffers').fill('2');
  await expect(page.getByTestId('es-error')).toHaveText('Buffer pages B must be a whole number from 3 to 1000 (a merge needs at least two input buffers and one output buffer). Showing the last answer that worked.');
  await expect(page.getByTestId('es-answer')).toContainText('999,000 pages');
  await page.getByTestId('es-buffers').fill('3');
  await page.getByTestId('es-keys-mode').click();
  await page.getByTestId('es-keylist').fill('9 x 3');
  await expect(page.getByTestId('es-error')).toHaveText('"x" is not a whole number from −9999 to 9999. Showing the last answer that worked.');
  await page.getByTestId('es-keylist').fill('9 −4 3 0 7');
  await page.getByTestId('es-perpage').fill('1');
  await expect(page.getByTestId('es-error')).toHaveCount(0);
  await expect(page.getByTestId('es-answer')).toHaveText('5 pages with 3 buffer pages: 2 runs after pass 0, 2 passes in all, 20 page I/Os.');
  await expect(page.getByTestId('es-sorted')).toHaveText('Sorted: −4 0 3 7 9');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=extsort&seed=7');
  const set = practiceSet(7, 5, ['extsort']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('External merge sort');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
