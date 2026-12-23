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

test('Byzantine generals lab: traitors, votes, bound, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('traitors');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 660');
  await page.getByTestId('lab-byzantine').click();
  await expect(page).toHaveURL(/\/lab\/byzantine$/);

  await expect(page.getByTestId('bg-answer')).toHaveText('The loyal lieutenants agree, but against a loyal commander’s order. L1: retreat.');
  await expect(page.getByTestId('bg-rule')).toHaveText('n = 3 is less than 3m + 1 = 4: nothing is guaranteed. Another lie may give another result.');
  await expect(page.getByTestId('bg-vote')).toHaveText('L1 counts attack, retreat: retreat.');
  await expect(page.getByTestId('bg-tree')).toContainText('L2 says: retreat');
  await both(page, '/lab/byzantine three generals', findings);
  await page.getByTestId('bg-example-1').click();
  await expect(page.getByTestId('bg-answer')).toHaveText('The loyal lieutenants agree and follow the order. L1: attack, L2: attack.');
  await expect(page.getByTestId('bg-rule')).toHaveText('1 traitor, m = 1 and n = 4 ≥ 3m + 1 = 4: it works whatever the traitors say.');
  await page.getByTestId('bg-example-3').click();
  await expect(page.getByTestId('bg-messages')).toContainText('OM(2) with 7 generals takes 156 messages.');
  await page.getByTestId('bg-me-4').click();
  await expect(page.getByTestId('bg-vote')).toContainText('As a traitor it need not act on it.');
  await both(page, '/lab/byzantine seven generals', findings);
  await page.getByTestId('bg-m-1').click();
  await expect(page.getByTestId('bg-answer')).toHaveText('The loyal lieutenants do not agree. L1: attack, L2: retreat, L3: attack, L5: attack, L6: retreat.');

  // Mistakes keep the last answer.
  await page.getByTestId('bg-traitors').fill('9');
  await expect(page.getByTestId('bg-error')).toHaveText('"9" is not a general. Use 0 for the commander and 1 to 6 for the lieutenants. Showing the last answer that worked.');
  await expect(page.getByTestId('bg-answer')).toContainText('do not agree');
  await page.getByTestId('bg-traitors').fill('');
  await expect(page.getByTestId('bg-error')).toHaveCount(0);
  await expect(page.getByTestId('bg-answer')).toContainText('agree and follow the order.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=byzantine&seed=7');
  const set = practiceSet(7, 5, ['byzantine']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Byzantine generals');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
