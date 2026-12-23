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

test('Slotted page lab: directory, holes, compaction, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('slot directory');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 660');
  await page.getByTestId('lab-slotted').click();
  await expect(page).toHaveURL(/\/lab\/slotpage$/);

  await expect(page.getByTestId('sp-answer')).toHaveText('At the end 4 records use 700 of 1000 bytes. 264 bytes are free in one piece and 0 in holes.');
  await expect(page.getByTestId('lab-note')).toHaveText('Insert 200 bytes and a new slot of 4. Slot 1 points to byte 800.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Insert 180 bytes and a new slot of 4. The free piece has only 68 bytes, but with the holes there is room: the page is compacted first. Slot 4 points to byte 300.');
  await expect(page.getByTestId('sp-free')).toHaveText('Free piece: 300 − 36 = 264 bytes. Holes: 0 bytes.');
  await both(page, '/lab/slotpage holes', findings);

  await page.getByTestId('sp-example-2').click();
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('sp-table')).toContainText('starts at');
  await both(page, '/lab/slotpage full', findings);
  await page.getByTestId('sp-example-1').click();
  await expect(page.getByTestId('sp-answer')).toHaveText('At the end 3 records use 760 of 1000 bytes. 208 bytes are free in one piece and 0 in holes.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Update slot 3 from 200 to 500 bytes. Even with its old bytes only 408 are free, so the new version goes to another page. Here the old one is kept.');

  // Mistakes keep the last answer.
  await page.getByTestId('sp-ops').fill('i10 d2');
  await expect(page.getByTestId('sp-error')).toHaveText('There is no slot 2 yet. Showing the last answer that worked.');
  await expect(page.getByTestId('sp-answer')).toHaveText('At the end 3 records use 760 of 1000 bytes. 208 bytes are free in one piece and 0 in holes.');
  await page.getByTestId('sp-ops').fill('i10 d1');
  await expect(page.getByTestId('sp-error')).toHaveCount(0);
  await expect(page.getByTestId('sp-answer')).toHaveText('At the end 0 records use 0 of 1000 bytes. 966 bytes are free in one piece and 10 in holes.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=slotpage&seed=7');
  const set = practiceSet(7, 5, ['slotpage']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Slotted page');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
