import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The capture–recapture lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Capture–recapture lab: overlap, estimates, no overlap, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('recapture');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 477');
  await page.getByTestId('lab-capture–recapture').click();
  await expect(page).toHaveURL(/\/lab\/recapture$/);

  await expect(page.getByTestId('rc-answer')).toHaveText('A found 10, B found 8, 5 in common. Estimated defects N ≈ 10·8/5 = 16 (Chapman 15.5). 13 found so far, about 3 still hidden; the inspection found 81.25% of them.');
  await expect(page.getByTestId('rc-table')).toContainText('D2 D4 D6 D8 D10');
  await both(page, '/lab/recapture review', findings);

  await page.getByTestId('rc-example-1').click();
  await expect(page.getByTestId('rc-answer')).toHaveText('A found 6, B found 9, 4 in common. Estimated defects N ≈ 6·9/4 = 13.5 (Chapman 13). 11 found so far, about 2.5 still hidden; the inspection found 81.48% of them.');
  await page.getByTestId('rc-example-3').click();
  await expect(page.getByTestId('rc-answer')).toHaveText('A found 3, B found 2, none in common, so Lincoln–Petersen a·b/c cannot be used. Chapman estimates 11 defects in all, about 6 still hidden after 5 found; with no overlap the estimate is very uncertain: inspect again.');
  await expect(page.getByTestId('rc-estimates')).toContainText('c = 0');
  await both(page, '/lab/recapture none', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('rc-b').fill('D4 d4');
  await expect(page.getByTestId('rc-error')).toContainText('Inspector B lists d4 twice.');
  await expect(page.getByTestId('rc-answer')).toContainText('none in common');
  await page.getByTestId('rc-b').fill('D2 D3 D4');
  await expect(page.getByTestId('rc-error')).toHaveCount(0);
  await expect(page.getByTestId('rc-answer')).toHaveText('A found 3, B found 3, 2 in common. Estimated defects N ≈ 3·3/2 = 4.5 (Chapman 4.333). 4 found so far, about 0.5 still hidden; the inspection found 88.89% of them.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=recapture&seed=7');
  const set = practiceSet(7, 5, ['recapture']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Capture–recapture defect estimate');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
