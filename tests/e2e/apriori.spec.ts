import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Apriori lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Apriori lab: frequent itemsets, pruning, rules, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('apriori');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 445');
  await page.getByTestId('lab-apriori').click();
  await expect(page).toHaveURL(/\/lab\/apriori$/);

  // Five market baskets, minimum support 3, confidence 60 %.
  await expect(page.getByTestId('apr-answer')).toHaveText('5 transactions, minimum support 3 (60 %): 8 frequent itemsets, the largest with 2 items, {beer, diaper}. 8 of 8 rules reach 60 % confidence; the strongest is {beer} → {diaper}: confidence 100 %, lift 1.25.');
  await expect(page.getByTestId('apr-saving')).toHaveText('13 candidates were counted and 0 were pruned without a pass over the data.');
  await expect(page.getByTestId('apr-level-3')).toHaveText('C3: {bread, diaper, milk} 2. L3: none.');
  await expect(page.getByTestId('apr-rules')).toContainText('diaper → beer');
  await both(page, '/lab/apriori baskets', findings);

  // Han and Kamber's nine transactions: four 3-candidates and the 4-candidate are pruned.
  await page.getByTestId('apr-example-1').click();
  await expect(page.getByTestId('apr-answer')).toHaveText('9 transactions, minimum support 2 (22.22 %): 13 frequent itemsets, the largest with 3 items, {i1, i2, i3}. 6 of 24 rules reach 70 % confidence; the strongest is {i5} → {i1, i2}: confidence 100 %, lift 2.25.');
  await expect(page.getByTestId('apr-saving')).toHaveText('17 candidates were counted and 5 were pruned without a pass over the data.');
  await expect(page.getByTestId('apr-level-3')).toContainText('{i2, i3, i4} pruned ({i3, i4} is not frequent)');
  await expect(page.getByTestId('apr-level-4')).toHaveText('C4: {i1, i2, i3, i5} pruned ({i2, i3, i5} is not frequent). L4: none.');
  await both(page, '/lab/apriori nine', findings);

  await page.getByTestId('apr-example-2').click();
  await expect(page.getByTestId('apr-answer')).toHaveText('6 transactions, minimum support 2 (33.33 %): 9 frequent itemsets, the largest with 3 items, {dbms, dsa, os}. 5 of 14 rules reach 75 % confidence; the strongest is {cn} → {dsa}: confidence 100 %, lift 1.2.');

  // Mistakes keep the last answer.
  await page.getByTestId('apr-sup').fill('9');
  await expect(page.getByTestId('apr-error')).toHaveText('The minimum support count must be a whole number from 1 to 6 (the number of transactions). Showing the last answer that worked.');
  await expect(page.getByTestId('apr-answer')).toContainText('9 frequent itemsets');
  await page.getByTestId('apr-sup').fill('2');
  await page.getByTestId('apr-tx').fill('dsa, os!\ndsa');
  await expect(page.getByTestId('apr-error')).toContainText('"os!" in transaction 1 is not an item name.');
  await page.getByTestId('apr-tx').fill('bread, milk\nbread, diaper, beer, eggs\nmilk, diaper, beer, cola\nbread, milk, diaper, beer\nbread, milk, diaper, cola');
  await page.getByTestId('apr-sup').fill('3');
  await page.getByTestId('apr-conf').fill('90');
  await expect(page.getByTestId('apr-error')).toHaveCount(0);
  await expect(page.getByTestId('apr-answer')).toHaveText('5 transactions, minimum support 3 (60 %): 8 frequent itemsets, the largest with 2 items, {beer, diaper}. 1 of 8 rules reaches 90 % confidence; the strongest is {beer} → {diaper}: confidence 100 %, lift 1.25.');
  await page.getByTestId('apr-sup').fill('4');
  await expect(page.getByTestId('apr-answer')).toHaveText('5 transactions, minimum support 4 (80 %): 3 frequent itemsets, all single items. No rules: a rule needs a frequent itemset of 2 or more items.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=apriori&seed=7');
  const set = practiceSet(7, 5, ['apriori']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Apriori: support, confidence and lift');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
