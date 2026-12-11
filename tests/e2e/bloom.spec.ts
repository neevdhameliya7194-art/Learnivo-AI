import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Bloom filter lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Bloom filter lab: bits, definite misses, false positives, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('bloom');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 148');
  await page.getByTestId('lab-bloom').click();
  await expect(page).toHaveURL(/\/lab\/bloom$/);

  await expect(page.getByTestId('bf-answer')).toHaveText('10 of 32 bits set after adding 4 words; false-positive chance ≈ 3.06%.');
  await expect(page.getByTestId('bf-bitstring')).toHaveText('Bits 0 to 31: 01001101110000100001100000001000');
  await expect(page.getByTestId('bf-add').first()).toContainText('cat → bits 7, 4, 1');
  await expect(page.getByTestId('bf-verdict')).toHaveText([
    'cat: possibly in the set, and it really was added',
    'bat: definitely not in the set (bit 2 is 0)',
    'cow: definitely not in the set (bits 16, 31 are 0)',
    'owl: possibly in the set, and it really was added',
  ]);
  await expect(page.getByTestId('bf-best')).toContainText('k = (m/n) ln 2 ≈ 5.55 hash functions');
  await page.getByTestId('bf-add').first().click();
  await both(page, '/lab/bloom animals', findings);

  await page.getByTestId('bf-example-3').click();
  await expect(page.getByTestId('bf-answer')).toHaveText('6 of 8 bits set after adding 6 words; false-positive chance ≈ 60.4%.');
  await expect(page.getByTestId('bf-verdict')).toHaveText(['x: definitely not in the set (bit 7 is 0)', 'y: possibly in the set, but it was never added (a false positive)', 'z: possibly in the set, but it was never added (a false positive)']);
  await both(page, '/lab/bloom crowded', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('bf-bits').fill('4');
  await expect(page.getByTestId('bf-error')).toContainText('Use 8 to 128 bits.');
  await expect(page.getByTestId('bf-answer')).toContainText('6 of 8 bits set');
  await page.getByTestId('bf-bits').fill('64');
  await expect(page.getByTestId('bf-error')).toHaveCount(0);
  await expect(page.getByTestId('bf-answer')).toContainText('of 64 bits set after adding 6 words');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=bloom&seed=7');
  const set = practiceSet(7, 5, ['bloom']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Bloom filter false positives');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
