import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The address-code lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Address-code lab: five machines, programs, the stack step by step, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('zero-address');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 514');
  await page.getByTestId('lab-instruction').click();
  await expect(page).toHaveURL(/\/lab\/addrcode$/);

  await expect(page.getByTestId('ax-answer')).toHaveText('Instructions: three-address 3, two-address 6, one-address 7, zero-address 8, load/store 8.');
  await expect(page.getByTestId('ax-postfix')).toHaveText('X = (A + B) * (C + D). Postfix: A B + C D + *');
  await expect(page.getByTestId('ax-program')).toContainText('MUL X, R1, R2');
  await page.getByTestId('ax-kind-one').click();
  await expect(page.getByTestId('ax-program')).toContainText('STORE T1');
  await expect(page.getByTestId('ax-rule')).toHaveText('Every operation works on the accumulator AC and one memory operand: ADD B means AC ← AC + M[B].');
  await expect(page.getByTestId('lab-note')).toHaveText('1. PUSH A: TOS ← M[A]');
  for (let i = 0; i < 6; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('7. MUL: pop (C + D) and (A + B), push (A + B) * (C + D)');
  await both(page, '/lab/addrcode Mano example', findings);

  await page.getByTestId('ax-example-1').click();
  await expect(page.getByTestId('ax-program')).toContainText('SUB T1');
  await expect(page.getByTestId('ax-compare')).toContainText('One-address (accumulator)');
  await both(page, '/lab/addrcode subtraction order', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ax-text').fill('X = A + 2');
  await expect(page.getByTestId('ax-error')).toHaveText('"2" is a number. Give constants a name (such as K) so every operand is in memory. Showing the last answer that worked.');
  await expect(page.getByTestId('ax-postfix')).toHaveText('Y = A - (B - C) * D. Postfix: A B C - D * -');
  await page.getByTestId('ax-text').fill('X = A * B + C');
  await expect(page.getByTestId('ax-error')).toHaveCount(0);
  await expect(page.getByTestId('ax-answer')).toHaveText('Instructions: three-address 2, two-address 4, one-address 4, zero-address 6, load/store 6.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=addrcode&seed=7');
  const set = practiceSet(7, 5, ['addrcode']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Zero- to three-address code');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
