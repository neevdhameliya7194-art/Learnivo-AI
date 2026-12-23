import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The decision-table testing lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('decision-table testing lab: full table, gaps, collapsed rules, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('decision-table');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 576');
  await page.getByTestId('lab-decision-table').click();
  await expect(page).toHaveURL(/\/lab\/dtable$/);

  await expect(page.getByTestId('dtab-answer')).toHaveText('16 rules in the full table collapse to 5, so 5 test cases cover every combination.');
  await expect(page.getByTestId('dtab-merge').nth(0)).toHaveText('R2 + R4: the same actions whatever b is, so b = −');
  await expect(page.getByTestId('dtab-actionkey')).toHaveText('A1 = Reject card; A2 = Ask PIN again; A3 = Dispense cash; A4 = Refuse amount');
  await expect(page.getByTestId('lab-note')).toHaveText('Rule 1 of 5: c=T p=T b=T l=T → Dispense cash. It stands for full-table rule R1. Test case: c=T, p=T, b=T, l=T.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Rule 5 of 5: c=F p=− b=− l=− → Reject card. It stands for 8 full-table rules R9, R10, R11, R12, R13, R14, R15, R16. Test case: c=F, p=T, b=T, l=T.');
  await expect(page.getByTestId('dtab-gap')).toHaveCount(0);
  await both(page, '/lab/dtable cash machine', findings);

  await page.getByTestId('dtab-example-1').click();
  await expect(page.getByTestId('dtab-answer')).toHaveText('8 rules in the full table collapse to 6, so 6 test cases cover every combination; 1 rule has no action (R8).');
  await expect(page.getByTestId('dtab-merge').nth(1)).toHaveText('R3 + R7: the same actions whatever m is, so m = −');
  await page.getByTestId('dtab-example-2').click();
  await expect(page.getByTestId('dtab-gap')).toHaveText('No action in R3, R4: the specification does not say what should happen there. Ask before testing.');
  await expect(page.getByTestId('lab-note')).toHaveText('Rule 1 of 3: u=T p=T → Show home page. It stands for full-table rule R1. Test case: u=T, p=T.');
  await both(page, '/lab/dtable login gap', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('dtab-actions').fill('Show home page: u & q');
  await expect(page.getByTestId('dtab-error')).toHaveText('Show home page uses q, which is not one of the conditions. Showing the last answer that worked.');
  await expect(page.getByTestId('dtab-answer')).toHaveText('4 rules in the full table collapse to 3, so 3 test cases cover every combination; 2 rules have no action (R3, R4).');
  await page.getByTestId('dtab-conditions').fill('a: 1\nb: 2\nc: 3\nd: 4\ne: 5');
  await expect(page.getByTestId('dtab-error')).toHaveText('Use at most 4 conditions (16 rules). Showing the last answer that worked.');
  await page.getByTestId('dtab-conditions').fill('a: adult?\ns: student?');
  await page.getByTestId('dtab-actions').fill('Ticket 50: a & ~s\nTicket 20: ~a | s');
  await expect(page.getByTestId('dtab-error')).toHaveCount(0);
  await expect(page.getByTestId('dtab-answer')).toHaveText('4 rules in the full table collapse to 3, so 3 test cases cover every combination.');
  await expect(page.getByTestId('dtab-merge')).toHaveText('R1 + R3: the same actions whatever a is, so a = −');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=dtable&seed=7');
  const set = practiceSet(7, 5, ['dtable']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Decision-table testing');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
