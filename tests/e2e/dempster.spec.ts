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

test('Dempster–Shafer lab: two doctors, vague sources, conflict, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('zadeh');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 794');
  await page.getByTestId('lab-dempster–shafer').click();
  await expect(page).toHaveURL(/\/lab\/dempster$/);

  await expect(page.getByTestId('ds-answer')).toHaveText('F has the most support: belief 0.7727, plausibility 0.9091. Conflict K = 0.12.');
  await expect(page.getByTestId('ds-conflict')).toHaveText('2. Products with nothing in common (∅) are conflict: K = 0.12.');
  await expect(page.getByTestId('ds-lead')).toHaveText('3. Add up equal sets and divide by 1 − K = 0.88. For {F}: (0.3 + 0.18 + 0.15 + 0.05) ÷ 0.88 = 0.7727.');
  await expect(page.getByTestId('ds-warning')).toHaveCount(0);
  await both(page, '/lab/dempster doctors', findings);
  await page.getByTestId('ds-example-1').click();
  await expect(page.getByTestId('ds-answer')).toHaveText('B has the most support: belief 0.42, plausibility 1. Conflict K = 0.');
  await expect(page.getByTestId('ds-conflict')).toHaveText('2. No pair of sets is without a common answer, so there is no conflict: K = 0.');
  await both(page, '/lab/dempster vague', findings);
  await page.getByTestId('ds-example-2').click();
  await expect(page.getByTestId('ds-answer')).toHaveText('T has the most support: belief 1, plausibility 1. Conflict K = 0.9999.');
  await expect(page.getByTestId('ds-warning')).toContainText('Do not trust it');
  await both(page, '/lab/dempster conflict', findings);
  // Mistakes keep the last answer.
  await page.getByTestId('ds-two').fill('C 1');
  await expect(page.getByTestId('ds-error')).toHaveText('The sources contradict each other completely (K = 1), so the rule cannot combine them. Showing the last answer that worked.');
  await expect(page.getByTestId('ds-answer')).toContainText('T has the most support');
  await page.getByTestId('ds-one').fill('M 0.5');
  await expect(page.getByTestId('ds-error')).toHaveCount(0);
  await expect(page.getByTestId('ds-answer')).toHaveText('C has the most support: belief 1, plausibility 1. Conflict K = 0.5.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=dempster&seed=7');
  const set = practiceSet(7, 5, ['dempster']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Dempster–Shafer evidence');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
