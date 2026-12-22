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

test('Acceptance sampling lab: OC curve, risks, AOQL, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('ltpd');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 505');
  await page.getByTestId('lab-acceptance').click();
  await expect(page).toHaveURL(/\/lab\/accsamp$/);

  await expect(page.getByTestId('acs-answer')).toHaveText('The plan n = 89, c = 2 accepts 93.97% of good lots and 9.187% of bad lots.');
  await expect(page.getByTestId('acs-line').nth(3)).toHaveText('Worst average outgoing quality (AOQL) = 1.525%, when lots arrive 2.528% defective.');
  await expect(page.getByTestId('acs-line').nth(4)).toHaveText('Smallest plan with α ≤ 5% and β ≤ 10%: n = 110, c = 3 (α = 0.02504, β = 0.09803).');
  await both(page, '/lab/accsamp first', findings);

  await page.getByTestId('acs-example-1').click();
  await expect(page.getByTestId('acs-answer')).toHaveText('The plan n = 20, c = 0 accepts 81.79% of good lots and 12.16% of bad lots.');
  await both(page, '/lab/accsamp zero', findings);
  await page.getByTestId('acs-example-2').click();
  await expect(page.getByTestId('acs-line').first()).toHaveText('Good lots (1% defective): Pa = 0.984, so the producer’s risk α = 1 − Pa = 0.01602.');

  // Mistakes keep the last answer.
  await page.getByTestId('acs-ltpd').fill('0.5');
  await expect(page.getByTestId('acs-error')).toHaveText('The LTPD must be above the AQL and at most 60%. Showing the last answer that worked.');
  await expect(page.getByTestId('acs-answer')).toHaveText('The plan n = 200, c = 5 accepts 98.4% of good lots and 6.234% of bad lots.');
  await page.getByTestId('acs-ltpd').fill('1.1');
  await expect(page.getByTestId('acs-error')).toHaveCount(0);
  await expect(page.getByTestId('acs-line').nth(4)).toContainText('No plan within the limits of this page');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=accsamp&seed=7');
  const set = practiceSet(7, 5, ['accsamp']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Acceptance sampling');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
