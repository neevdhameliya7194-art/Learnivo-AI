import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The check digit lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Check digit lab: Luhn, ISBN-10 and ISBN-13, missed swaps, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('luhn');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 718');
  await page.getByTestId('lab-check').click();
  await expect(page).toHaveURL(/\/lab\/checkdigit$/);

  await expect(page.getByTestId('cd-answer')).toHaveText('79927398713 passes the Luhn check: the sum is 70, a multiple of 10.');
  await expect(page.getByTestId('cd-step-1')).toHaveText('2. Sum = 7 + 9 + 9 + 4 + 7 + 6 + 9 + 7 + 7 + 2 + 3 = 70.');
  await expect(page.getByTestId('cd-table')).toContainText('0 of 9');
  await both(page, '/lab/checkdigit luhn', findings);

  await page.getByTestId('cd-example-1').click();
  await expect(page.getByTestId('cd-answer')).toHaveText('9780306406157 passes the ISBN-13 check: the sum is 100, a multiple of 10.');
  await expect(page.getByTestId('cd-step-4')).toHaveText('5. Swaps of neighbours it would miss here: 61 ↔ 16 at places 10 and 11.');
  await both(page, '/lab/checkdigit isbn13', findings);

  await page.getByTestId('cd-example-2').click();
  await expect(page.getByTestId('cd-answer')).toHaveText('080442957X passes the ISBN-10 check: the sum is 209, a multiple of 11.');
  await expect(page.getByTestId('cd-step-3')).toContainText('= 10, written X');

  await page.getByTestId('cd-example-3').click();
  await expect(page.getByTestId('cd-answer')).toHaveText('10900 passes the Luhn check: the sum is 10, a multiple of 10.');
  await expect(page.getByTestId('cd-table')).toContainText('2 of 3');

  // Mistakes keep the last answer.
  await page.getByTestId('cd-number').fill('7992 73A8');
  await expect(page.getByTestId('cd-error')).toHaveText('A Luhn number has only the digits 0 to 9 (spaces and hyphens are ignored). Showing the last answer that worked.');
  await expect(page.getByTestId('cd-answer')).toContainText('10900 passes the Luhn check');
  await page.getByTestId('cd-number').fill('79927398710');
  await expect(page.getByTestId('cd-error')).toHaveCount(0);
  await expect(page.getByTestId('cd-answer')).toHaveText('79927398710 fails the Luhn check: the sum is 67, which leaves remainder 7 when divided by 10. The check digit should be 3.');
  await page.getByTestId('cd-scheme-isbn13').click();
  await expect(page.getByTestId('cd-error')).toContainText('An ISBN-13 has exactly 13 digits. You typed 11.');
  await expect(page.getByTestId('cd-answer')).toContainText('79927398710 fails the Luhn check');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=checkdigit&seed=7');
  const set = practiceSet(7, 5, ['checkdigit']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Check digits (Luhn and ISBN)');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
