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

test('Victim cache lab: swaps, conflicts, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('thrown out direct-mapped');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 791');
  await page.getByTestId('lab-victim').click();
  await expect(page).toHaveURL(/\/lab\/victimcache$/);

  await expect(page.getByTestId('vic-answer')).toHaveText('3 trips to memory in 8 accesses. Without the victim cache there would be 8.');
  await expect(page.getByTestId('vic-time')).toHaveText('Mean time for one access: 9.125 cycles. Without the victim cache: 21.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Block 0 belongs in line 0 mod 4 = 0. Block 4 is there, but the victim cache still has 0. The two swap places, with no trip to memory.');
  await both(page, '/lab/victimcache two blocks', findings);
  await page.getByTestId('vic-example-1').click();
  await expect(page.getByTestId('vic-answer')).toHaveText('9 trips to memory in 9 accesses. The victim cache saves none here.');
  await page.getByTestId('vic-entries').fill('2');
  await expect(page.getByTestId('vic-answer')).toHaveText('3 trips to memory in 9 accesses. Without the victim cache there would be 9.');
  // Mistakes keep the last answer.
  await page.getByTestId('vic-lines').fill('3');
  await expect(page.getByTestId('vic-error')).toHaveText('The main cache has 2, 4 or 8 lines. Showing the last answer that worked.');
  await expect(page.getByTestId('vic-answer')).toHaveText('3 trips to memory in 9 accesses. Without the victim cache there would be 9.');
  await page.getByTestId('vic-lines').fill('8');
  await expect(page.getByTestId('vic-error')).toHaveCount(0);
  await both(page, '/lab/victimcache eight lines', findings);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=victimcache&seed=7');
  const set = practiceSet(7, 5, ['victimcache']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Victim cache');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
