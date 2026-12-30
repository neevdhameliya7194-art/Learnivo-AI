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

test('Discrete logarithm lab: table, giant steps, no answer, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('discrete logarithm');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 742');
  await page.getByTestId('lab-baby-step').click();
  await expect(page).toHaveURL(/\/lab\/bsgs$/);

  await expect(page.getByTestId('bg-answer')).toHaveText('x = 6: 5^6 ≡ 8 (mod 23). Found after 5 table entries and 1 giant step.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Giant step 1: 8 × 15 mod 23 = 5. The table has 5 at j = 1, so x = 1 × 5 + 1 = 6.');
  await both(page, '/lab/bsgs small', findings);
  await page.getByTestId('bg-example-2').click();
  await expect(page.getByTestId('bg-answer')).toHaveText('No x gives 2^x ≡ 5 (mod 23): 5 is not a power of 2.');
  await page.getByTestId('bg-example-3').click();
  await expect(page.getByTestId('bg-line').nth(2)).toHaveText('Check: 5^535 mod 2003 = 1234.');
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/bsgs large', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('bg-example-0').click();
  await page.getByTestId('bg-p').fill('21');
  await expect(page.getByTestId('bg-error')).toHaveText('21 is not a prime number. Showing the last answer that worked.');
  await expect(page.getByTestId('bg-answer')).toContainText('x = 6');
  await page.getByTestId('bg-p').fill('29');
  await expect(page.getByTestId('bg-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=bsgs&seed=7');
  const set = practiceSet(7, 5, ['bsgs']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Discrete logarithm');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
