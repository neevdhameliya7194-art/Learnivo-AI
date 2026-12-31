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

test('Treap lab: insertion, deletion, rotations, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('treap');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 812');
  await page.getByTestId('lab-treap').click();
  await expect(page).toHaveURL(/\/lab\/treap$/);

  await expect(page.getByTestId('trp-answer')).toHaveText('7 keys on 4 levels after 5 rotations. The root is 40, with the highest priority, 91.');
  await expect(page.getByTestId('trp-plain')).toHaveText('A plain search tree after the same steps has 7 levels.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Priority 62 beats 35, so rotate left: 20 moves above 10.');
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/treap keys in order', findings);
  await page.getByTestId('trp-example-2').click();
  await expect(page.getByTestId('trp-answer')).toHaveText('5 keys on 4 levels after 4 rotations. The root is 70, with the highest priority, 73.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('40 is a leaf now. Remove it.');
  // Mistakes keep the last answer.
  await page.getByTestId('trp-ops').fill('10:5 20:5');
  await expect(page.getByTestId('trp-error')).toHaveText('The priority 5 is used twice. Every priority must differ. Showing the last answer that worked.');
  await expect(page.getByTestId('trp-answer')).toHaveText('5 keys on 4 levels after 4 rotations. The root is 70, with the highest priority, 73.');
  await page.getByTestId('trp-ops').fill('100:901 200:902 300:903 400:904 500:905 600:906 700:907 800:908 900:909 910:910 920:911 930:912 940:913 950:914');
  await expect(page.getByTestId('trp-error')).toHaveCount(0);
  await expect(page.getByTestId('trp-answer')).toHaveText('14 keys on 14 levels after 13 rotations. The root is 950, with the highest priority, 914.');
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/treap fourteen keys', findings);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=treap&seed=7');
  const set = practiceSet(7, 5, ['treap']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Treaps');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
