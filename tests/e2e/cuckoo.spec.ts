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

test('Cuckoo hashing lab: pushes, the search, an endless circle, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('cuckoo');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 585');
  await page.getByTestId('lab-cuckoo').click();
  await expect(page).toHaveURL(/\/lab\/cuckoo$/);

  await expect(page.getByTestId('cu-answer')).toHaveText('All 7 keys are stored, and any search looks at two slots at most.');
  await expect(page.getByTestId('cu-line').nth(2)).toHaveText('Keys were pushed out 6 times in all. The most for one new key: 3 times, for 105.');
  await expect(page.getByTestId('cu-line').nth(4)).toHaveText('Find 75: table 1, slot 9 holds 53; table 2, slot 6 holds 75. Found after two looks.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Insert 53: table 1, slot 9 holds 20. 53 takes the slot and 20 must go to table 2.');
  await both(page, '/lab/cuckoo push', findings);
  await page.getByTestId('cu-example-1').click();
  await expect(page.getByTestId('cu-line').nth(2)).toHaveText('No key was ever pushed out.');
  await expect(page.getByTestId('cu-line').nth(4)).toHaveText('Find 26: table 1, slot 5 holds 33; table 2, slot 3 is empty. It is in neither home, so it is not stored.');
  await page.getByTestId('cu-example-3').click();
  await expect(page.getByTestId('cu-line').nth(3)).toHaveText('8 of 14 slots are full: a load of 57%.');
  await page.getByTestId('cu-example-2').click();
  await expect(page.getByTestId('cu-answer')).toHaveText('56 cannot be inserted: the keys push each other out in a circle. The table must be built again.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('The same position has come back, so the keys would push each other out for ever. 56 has no home. The table must be built again with other hash functions or more slots.');
  await both(page, '/lab/cuckoo circle', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('cu-keys').fill('6 12 6');
  await expect(page.getByTestId('cu-error')).toHaveText('6 is listed twice. Each key is stored once. Showing the last answer that worked.');
  await expect(page.getByTestId('cu-answer')).toHaveText('56 cannot be inserted: the keys push each other out in a circle. The table must be built again.');
  await page.getByTestId('cu-keys').fill('6 12 31');
  await expect(page.getByTestId('cu-error')).toHaveCount(0);
  await expect(page.getByTestId('cu-answer')).toHaveText('All 3 keys are stored, and any search looks at two slots at most.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=cuckoo&seed=7');
  const set = practiceSet(7, 5, ['cuckoo']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Cuckoo hashing');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
