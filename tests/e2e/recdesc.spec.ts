import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The recursive-descent lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Recursive-descent lab: calls, call stack, postfix, syntax errors, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('recursive-descent');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 808');
  await page.getByTestId('lab-recursive-descent').click();
  await expect(page).toHaveURL(/\/lab\/recdesc$/);

  await expect(page.getByTestId('rd-answer')).toHaveText('Accepted: 5 tokens, 11 procedure calls, call stack at most 5 deep. Postfix: a b c * +');
  await expect(page.getByTestId('lab-note')).toHaveText('1. E: next is “a”; use E → T E′.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('3. F: next is “a”; use F → name.');
  await expect(page.getByTestId('rd-stack')).toHaveText('Call stack: E → T → F');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('6. E′: next is “+”; use E′ → + T E′.');
  await expect(page.getByTestId('rd-stack')).toHaveText('Call stack: E → E′');
  await expect(page.getByTestId('rd-table')).toContainText('E has returned at the end of the input: accepted.');
  await both(page, '/lab/recdesc a + b * c', findings);

  await page.getByTestId('rd-example-1').click();
  await expect(page.getByTestId('rd-answer')).toHaveText('Accepted: 11 tokens, 25 procedure calls, call stack at most 8 deep. Postfix: a b + c 2 − *');
  await page.getByTestId('rd-example-2').click();
  await expect(page.getByTestId('rd-answer')).toHaveText('Accepted: 5 tokens, 13 procedure calls, call stack at most 5 deep. Postfix: x y − z −');
  await page.getByTestId('rd-example-3').click();
  await expect(page.getByTestId('rd-answer')).toHaveText('Rejected at token 6: F expects “(”, a name or a number but finds “)”.');
  await both(page, '/lab/recdesc syntax error', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('rd-input').fill('a % b');
  await expect(page.getByTestId('rd-error')).toHaveText('"%" cannot appear in an expression. Use names, numbers, + − * / and brackets. Showing the last answer that worked.');
  await expect(page.getByTestId('rd-answer')).toContainText('Rejected at token 6');
  await page.getByTestId('rd-input').fill('a + 2');
  await expect(page.getByTestId('rd-error')).toHaveCount(0);
  await expect(page.getByTestId('rd-answer')).toHaveText('Accepted: 3 tokens, 9 procedure calls, call stack at most 4 deep. Postfix: a 2 +');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=recdesc&seed=7');
  const set = practiceSet(7, 5, ['recdesc']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Recursive-descent parsing');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
