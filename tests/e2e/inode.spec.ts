import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The inode lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('inode lab: largest file, a file of a given size, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-tag-operating-systems').click();
  await page.getByTestId('lab-inodes').click();
  await expect(page).toHaveURL(/\/lab\/inode$/);

  await expect(page.getByTestId('inode-answer')).toHaveText('Largest file ≈ 4.004 TB');
  await expect(page.getByTestId('inode-step').first()).toHaveText('1. Pointers in one block = block size ÷ pointer size = 4096 ÷ 4 = 1024.');
  await expect(page.getByTestId('inode-note')).toContainText('1024³ × 4096 bytes');
  await expect(page.getByTestId('inode-file-answer')).toHaveText('100 data blocks and 1 index block; deepest pointer used: single indirect');
  await both(page, '/lab/inode classic', findings);

  await page.getByTestId('inode-example-1').click();
  await expect(page.getByTestId('inode-answer')).toHaveText('Largest file ≈ 64.26 MB');
  await page.getByTestId('inode-size').fill('5000');
  await expect(page.getByTestId('inode-file-answer')).toHaveText('5 data blocks and 0 index blocks; deepest pointer used: direct');

  // Mistakes keep the last answers.
  await page.getByTestId('inode-size').fill('99999999999');
  await expect(page.getByTestId('inode-file-error')).toContainText('its limit is 64.26 MB');
  await expect(page.getByTestId('inode-file-answer')).toHaveText('5 data blocks and 0 index blocks; deepest pointer used: direct');
  await page.getByTestId('inode-pointer').fill('0');
  await expect(page.getByTestId('inode-error')).toContainText('The pointer size must be a whole number of bytes from 1 to 16.');
  await expect(page.getByTestId('inode-answer')).toHaveText('Largest file ≈ 64.26 MB');
  await both(page, '/lab/inode errors', findings);
  await page.getByTestId('inode-example-3').click();
  await expect(page.getByTestId('inode-answer')).toHaveText('Largest file ≈ 4 KB');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=inode&seed=7');
  const set = practiceSet(7, 5, ['inode']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Largest file of an inode');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
