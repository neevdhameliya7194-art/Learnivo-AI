import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Residue number lab: channels, reading back, overflow, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('carry-free');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 792');
  await page.getByTestId('lab-carry-free').click();
  await expect(page).toHaveURL(/\/lab\/resnum$/);

  await expect(page.getByTestId('rn-answer')).toHaveText('8 × 12 has the remainders (0, 1, 5), which read back as 96.');
  await expect(page.getByTestId('rn-sum')).toHaveText('M = 3 × 5 × 7 = 105. The products add up to 96, and 96 mod 105 = 96.');
  await expect(page.getByTestId('rn-width')).toHaveText('The widest channel handles 3 bits. One ordinary number up to 104 needs 7 bits, and its carry may run through all of them.');
  await both(page, '/lab/resnum multiply', findings);
  await page.getByTestId('rn-example-1').click();
  await expect(page.getByTestId('rn-answer')).toHaveText('123 + 200 has the remainders (1, 3, 8), which read back as 323.');
  await expect(page.getByTestId('rn-table')).toContainText('1323');
  await both(page, '/lab/resnum add', findings);
  await page.getByTestId('rn-op-1').click();
  await expect(page.getByTestId('rn-answer')).toHaveText('Wrong answer: 123 − 200 = −77 is outside 0 to 503, so the remainders (0, 3, 4) read back as 427.');
  await page.getByTestId('rn-example-2').click();
  await expect(page.getByTestId('rn-answer')).toContainText('Wrong answer: 11 × 13 = 143 is outside 0 to 104');
  await both(page, '/lab/resnum overflow', findings);
  // Mistakes keep the last answer.
  await page.getByTestId('rn-moduli').fill('4 5 6');
  await expect(page.getByTestId('rn-error')).toHaveText('4 and 6 share the factor 2. No two moduli may have a common factor. Showing the last answer that worked.');
  await expect(page.getByTestId('rn-answer')).toContainText('11 × 13 = 143');
  await page.getByTestId('rn-moduli').fill('7 5 9');
  await expect(page.getByTestId('rn-error')).toHaveCount(0);
  await expect(page.getByTestId('rn-answer')).toHaveText('11 × 13 has the remainders (3, 3, 8), which read back as 143.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=resnum&seed=7');
  const set = practiceSet(7, 5, ['resnum']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Residue number system');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
