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

test('VIPT cache lab: index bits, synonyms, safe sizes, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('synonyms');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 806');
  await page.getByTestId('lab-vipt').click();
  await expect(page).toHaveURL(/\/lab\/viptcache$/);

  await expect(page.getByTestId('vp-answer')).toContainText('Not safe: 1 index bit (bit 12) can change in translation');
  await expect(page.getByTestId('vp-sets')).toContainText('0x12340 leads to set 13, but 0x57340 leads to set 77.');
  await expect(page.getByTestId('vp-fix')).toHaveText('4. 32 KB is safe with 8 ways or more. With 4 ways the largest safe size is 16 KB.');
  await both(page, '/lab/viptcache 4-way', findings);
  await page.getByTestId('vp-example-1').click();
  await expect(page.getByTestId('vp-answer')).toContainText('Safe: every index bit is inside the page offset');
  await expect(page.getByTestId('vp-sets')).toContainText('Both addresses lead to set 13.');
  await expect(page.getByTestId('vp-lucky')).toHaveCount(0);
  await both(page, '/lab/viptcache 8-way', findings);
  await page.getByTestId('vp-example-2').click();
  await expect(page.getByTestId('vp-answer')).toContainText('3 index bits (bits 12 to 14)');
  await expect(page.getByTestId('vp-sets')).toContainText('leads to set 461');
  await both(page, '/lab/viptcache 64 KB', findings);
  // Mistakes keep the last answer.
  await page.getByTestId('vp-va2').fill('57350');
  await expect(page.getByTestId('vp-error')).toContainText('must have the same page offset, the last 12 bits. Here they are 0x340 and 0x350. Showing the last answer that worked.');
  await expect(page.getByTestId('vp-sets')).toContainText('leads to set 461');
  await page.getByTestId('vp-va2').fill('1a340');
  await expect(page.getByTestId('vp-error')).toHaveCount(0);
  await expect(page.getByTestId('vp-sets')).toContainText('Both addresses lead to set 141.');
  await expect(page.getByTestId('vp-lucky')).toContainText('happen to agree');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=viptcache&seed=7');
  const set = practiceSet(7, 5, ['viptcache']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Virtually indexed caches');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
