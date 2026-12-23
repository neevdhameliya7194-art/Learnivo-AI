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

test('Git bisect lab: halving suspects, merged branches, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('git bisect');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 636');
  await page.getByTestId('lab-git').click();
  await expect(page).toHaveURL(/\/lab\/gitbisect$/);

  await expect(page.getByTestId('gb-answer')).toHaveText('c6 is the first bad commit, found among 8 suspects with 3 tests. The most this history can need is 3 tests.');
  await expect(page.getByTestId('lab-note')).toHaveText('8 suspects. Test c4: it is good, so it and the 3 suspects inside it are cleared. 4 suspects are left.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toContainText('Only c6 is left, so it is the first bad commit.');
  await expect(page.getByTestId('gb-table')).toContainText('good');
  await both(page, '/lab/gitbisect straight', findings);

  await page.getByTestId('gb-example-1').click();
  await expect(page.getByTestId('gb-answer')).toContainText('F is the first bad commit, found among 7 suspects');
  await both(page, '/lab/gitbisect merged', findings);
  await page.getByTestId('gb-example-2').click();
  await expect(page.getByTestId('gb-answer')).toHaveText('v1 is the first bad commit, found among 16 suspects with 4 tests. The most this history can need is 4 tests.');
  await page.getByTestId('gb-example-3').click();
  await expect(page.getByTestId('gb-answer')).toContainText('d1 is the first bad commit');
  await both(page, '/lab/gitbisect two branches', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('gb-culprit').fill('r');
  await expect(page.getByTestId('gb-error')).toHaveText('The first bad commit must be in z but not in r. Showing the last answer that worked.');
  await expect(page.getByTestId('gb-answer')).toContainText('d1 is the first bad commit');
  await page.getByTestId('gb-culprit').fill('b2');
  await expect(page.getByTestId('gb-error')).toHaveCount(0);
  await expect(page.getByTestId('gb-answer')).toContainText('b2 is the first bad commit');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=gitbisect&seed=7');
  const set = practiceSet(7, 5, ['gitbisect']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Git bisect');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
