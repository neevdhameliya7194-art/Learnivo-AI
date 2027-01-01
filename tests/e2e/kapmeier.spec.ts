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

test('Kaplan–Meier lab: censored times, the curve, the log-rank test, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('kaplan');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 823');
  await page.getByTestId('lab-kaplan–meier').click();
  await expect(page).toHaveURL(/\/lab\/kapmeier$/);

  await expect(page.getByTestId('km-answer')).toHaveText('The curve falls to one half or less at time 23.');
  await expect(page.getByTestId('km-line').nth(2)).toHaveText('At 15: 5 at risk, 1 fails. S = 0.75 × 4/5 = 0.6.');
  await expect(page.getByTestId('km-chi')).toHaveCount(0);
  await both(page, '/lab/kapmeier one group', findings);

  await page.getByTestId('km-example-1').click();
  await expect(page.getByTestId('km-answer')).toHaveText('Curve A falls to one half or less at time 24. Curve B falls to one half or less at time 17. The data do not show a difference (p = 0.261).');
  await page.getByTestId('km-example-2').click();
  await expect(page.getByTestId('km-answer')).toHaveText('Curve A falls to one half or less at time 23. Curve B falls to one half or less at time 8. The two curves differ (p < 0.0001).');
  await expect(page.getByTestId('km-chi')).toHaveText('Failures in A: 9, expected 19.25, variance 6.257. χ² = (9 − 19.25)² ÷ 6.257 = 16.79. The 5% limit is 3.841.');
  await both(page, '/lab/kapmeier two groups', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('km-b').fill('4, 7x');
  await expect(page.getByTestId('km-error')).toHaveText('Group B: "7x" is not a time. Write 12, or 12+ if it was still working then. Showing the last answer that worked.');
  await expect(page.getByTestId('km-answer')).toContainText('The two curves differ');
  await page.getByTestId('km-b').fill('');
  await expect(page.getByTestId('km-error')).toHaveCount(0);
  await expect(page.getByTestId('km-answer')).toHaveText('The curve falls to one half or less at time 23.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=kapmeier&seed=7');
  const set = practiceSet(7, 5, ['kapmeier']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Kaplan–Meier curve');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
