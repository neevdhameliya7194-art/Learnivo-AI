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

test('Secret sharing lab: shares, recovery, too few shares, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('open the safe');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 654');
  await page.getByTestId('lab-secret').click();
  await expect(page).toHaveURL(/\/lab\/shamir$/);

  await expect(page.getByTestId('sh-answer')).toHaveText('Shares 1, 2 and 3 give the secret 13.');
  await expect(page.getByTestId('sh-formula')).toHaveText('f(x) = 13 + 10x + 2x² mod 17');
  await expect(page.getByTestId('lab-note')).toHaveText('Share 1: L = 2·3 / (2 − 1)·(3 − 1) = 6 / 2. The inverse of 2 is 9, so L = 3. 8 × 3 = 7 mod 17. Sum so far: 7.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toContainText('Sum so far: 13.');
  await both(page, '/lab/shamir three of five', findings);

  await page.getByTestId('sh-example-1').click();
  await expect(page.getByTestId('sh-answer')).toHaveText('Shares 2 and 5 are too few: 3 are needed. Every secret from 0 to 16 is still equally possible.');
  await expect(page.getByTestId('sh-few')).toBeVisible();
  await expect(page.getByTestId('sh-table')).toHaveCount(0);
  await both(page, '/lab/shamir too few', findings);
  await page.getByTestId('sh-example-3').click();
  await expect(page.getByTestId('sh-answer')).toHaveText('Shares 2, 4, 5 and 8 give the secret 321.');

  // Mistakes keep the last answer.
  await page.getByTestId('sh-p').fill('999');
  await expect(page.getByTestId('sh-error')).toHaveText('The modulus p must be a prime number from 5 to 997. Showing the last answer that worked.');
  await expect(page.getByTestId('sh-answer')).toContainText('the secret 321');
  await page.getByTestId('sh-p').fill('991');
  await expect(page.getByTestId('sh-error')).toHaveCount(0);
  await expect(page.getByTestId('sh-formula')).toContainText('mod 991');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=shamir&seed=7');
  const set = practiceSet(7, 5, ['shamir']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Shamir secret sharing');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
