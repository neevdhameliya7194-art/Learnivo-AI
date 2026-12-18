import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The decoder lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Decoder implementation lab: OR and NOR gates, the high output, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('decoder nor');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 388');
  await page.getByTestId('lab-decoder').click();
  await expect(page).toHaveURL(/\/lab\/decoderfn$/);

  await expect(page.getByTestId('df-answer')).toHaveText('A 3-to-8 decoder with 2 gates (8 gate inputs). Input ABC = 011 makes D3 high, so F1 = 0, F2 = 1.');
  await expect(page.getByTestId('df-expr-F1')).toHaveText('F1 = D1 + D2 + D4 + D7. F1 has 4 of the 8 minterms, so OR those 4 outputs.');
  await expect(page.getByTestId('df-expr-F2')).toHaveText('F2 = D3 + D5 + D6 + D7. F2 has 4 of the 8 minterms, so OR those 4 outputs.');
  await expect(page.getByTestId('df-table')).toContainText('A′BC');
  await both(page, '/lab/decoderfn full adder', findings);

  await page.getByTestId('df-example-1').click();
  await expect(page.getByTestId('df-answer')).toHaveText('A 3-to-8 decoder with 1 gate (2 gate inputs). Input ABC = 100 makes D4 high, so F1 = 0.');
  await expect(page.getByTestId('df-expr-F1')).toHaveText('F1 = (D4 + D7)′. F1 has 6 of the 8 minterms, more than half, so NOR the 2 outputs it leaves out.');
  await page.getByTestId('df-test').fill('101');
  await expect(page.getByTestId('df-answer')).toHaveText('A 3-to-8 decoder with 1 gate (2 gate inputs). Input ABC = 101 makes D5 high, so F1 = 1.');

  await page.getByTestId('df-example-3').click();
  await expect(page.getByTestId('df-answer')).toHaveText('A 4-to-16 decoder with 1 gate (6 gate inputs). Input ABCD = 1011 makes D11 high, so F1 = 1.');
  await both(page, '/lab/decoderfn 4-to-16', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('df-fns').fill('2 3 16');
  await expect(page.getByTestId('df-error')).toHaveText('"16" is not a minterm. Use whole numbers 0 to 15. Showing the last answer that worked.');
  await expect(page.getByTestId('df-answer')).toContainText('A 4-to-16 decoder with 1 gate (6 gate inputs)');
  await page.getByTestId('df-fns').fill('9');
  await expect(page.getByTestId('df-error')).toHaveCount(0);
  await expect(page.getByTestId('df-answer')).toHaveText('A 4-to-16 decoder with 0 gates (0 gate inputs). Input ABCD = 1011 makes D11 high, so F1 = 0.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=decoderfn&seed=7');
  const set = practiceSet(7, 5, ['decoderfn']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Functions on a decoder');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
