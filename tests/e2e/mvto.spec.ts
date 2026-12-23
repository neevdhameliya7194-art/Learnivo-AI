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

test('MVTO lab: old versions, late writes, cascades, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('multiversion');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 579');
  await page.getByTestId('lab-multiversion').click();
  await expect(page).toHaveURL(/\/lab\/mvto$/);

  await expect(page.getByTestId('mv-answer')).toHaveText('Nobody is rolled back. T1, T2, T3 and T4 can commit.');
  await expect(page.getByTestId('mv-line').nth(3)).toHaveText('Ordinary timestamp ordering, with one version of each item, would refuse R2(A) and roll back T2.');
  for (let i = 0; i < 5; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('R2(A): T2 reads T1’s version of A, because newer ones come from younger transactions. Its read time stays 3.');
  await both(page, '/lab/mvto late read', findings);

  await page.getByTestId('mv-example-1').click();
  await expect(page.getByTestId('mv-answer')).toHaveText('T2 is rolled back. T1 and T3 can commit.');
  await page.getByTestId('mv-example-2').click();
  await expect(page.getByTestId('mv-answer')).toHaveText('T1, T2 and T3 are rolled back. T4 can commit.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('R4(A): T4 reads the first version of A. Its read time becomes 4.');
  await both(page, '/lab/mvto cascade', findings);
  await page.getByTestId('mv-example-3').click();
  await expect(page.getByTestId('mv-line').nth(1)).toHaveText('Reads: R1(A) gets the first version; R1(B) gets the first version; R1(A) gets the first version.');

  // Mistakes keep the last answer.
  await page.getByTestId('mv-schedule').fill('R1(A) X2(A)');
  await expect(page.getByTestId('mv-error')).toHaveText('“X2(A)” is not an operation. Write R1(A) for a read by T1 and W2(B) for a write by T2. Showing the last answer that worked.');
  await expect(page.getByTestId('mv-answer')).toHaveText('Nobody is rolled back. T1, T2, T3 and T4 can commit.');
  await page.getByTestId('mv-schedule').fill('W1(A) R2(A) W1(A)');
  await expect(page.getByTestId('mv-error')).toHaveCount(0);
  await expect(page.getByTestId('mv-answer')).toHaveText('T1 and T2 are rolled back. Nobody can commit.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=mvto&seed=7');
  const set = practiceSet(7, 5, ['mvto']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Multiversion timestamp ordering');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
