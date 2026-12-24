import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The directory coherence lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('directory coherence lab: messages, presence bits, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('presence bits');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 707');
  await page.getByTestId('lab-directory-based').click();
  await expect(page).toHaveURL(/\/lab\/dircoh$/);

  await expect(page.getByTestId('dc-answer')).toHaveText('16 messages and 2 invalidations. The directory disturbs other caches 3 times; a snooping bus would do so 15 times.');
  await expect(page.getByTestId('lab-note')).toHaveText('P1 reads A, read miss: no cache holds the block, so memory supplies it. 2 messages; A is Shared {P1}.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('P2 writes A, upgrade: the directory invalidates P1, P3 only, and P2 becomes the owner. 6 messages; A is Exclusive {P2}.');
  await expect(page.getByTestId('dc-messages')).toContainText('acknowledge');
  await expect(page.getByTestId('dc-table')).toContainText('Exclusive');
  await expect(page.getByTestId('dc-size')).toHaveText('Each entry needs 4 presence bits and 2 state bits: 6 bits for a 64-byte (512-bit) block, 1.17% extra memory.');
  await both(page, '/lab/dircoh four', findings);
  await page.getByTestId('dc-example-2').click();
  await expect(page.getByTestId('dc-answer')).toHaveText('22 messages and 3 invalidations. The directory disturbs other caches 4 times; a snooping bus would do so 49 times.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await both(page, '/lab/dircoh eight', findings);
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('dc-messages')).toHaveText('A hit: nothing is sent.');

  // Mistakes keep the last answer.
  await page.getByTestId('dc-ops').fill('1RA 9WA');
  await expect(page.getByTestId('dc-error')).toContainText('There is no processor 9; they are numbered 1 to 8.');
  await expect(page.getByTestId('dc-answer')).toContainText('22 messages');
  await page.getByTestId('dc-example-1').click();
  await expect(page.getByTestId('dc-error')).toHaveCount(0);
  await expect(page.getByTestId('dc-answer')).toContainText('18 messages and 3 invalidations.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=dircoh&seed=7');
  const set = practiceSet(7, 5, ['dircoh']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Directory-based coherence');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
