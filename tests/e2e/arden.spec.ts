import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Arden's theorem lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test("Arden's theorem lab: equations, Arden's rule, substitution, mistakes and practice", async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('arden');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 540');
  await page.getByTestId('lab-arden').click();
  await expect(page).toHaveURL(/\/lab\/arden$/);

  await expect(page.getByTestId('ar-answer')).toHaveText('Regular expression: 1* + 1*0(1 + 01*0)*01*');
  await expect(page.getByTestId('ar-line').nth(3)).toHaveText('The language is the sum over the accepting state A.');
  await expect(page.getByTestId('ar-line').nth(4)).toHaveText('Check: the expression and the automaton agree on all 2047 strings of length 0 to 10.');
  await expect(page.getByTestId('ar-eq')).toHaveText(['A = A·1 + B·0 + ε', 'B = A·0 + B·1']);
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText("A = A·1 + B·0 + ε has the form R = Q + RP with P = 1, so by Arden's theorem A = Q·P* = B·01* + 1*. Put A into B: B = B·(1 + 01*0) + 1*0");
  await expect(page.getByTestId('ar-eq')).toHaveText(['A = B·01* + 1*', 'B = B·(1 + 01*0) + 1*0']);
  await both(page, '/lab/arden even zeros', findings);

  await page.getByTestId('ar-example-1').click();
  await expect(page.getByTestId('ar-answer')).toHaveText('Regular expression: (a + b)*ab');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('ar-eq')).toHaveText(['q1 = (a + b)*', 'q3 = (a + b)*ab', 'q2 = (a + b)*a']);

  await page.getByTestId('ar-example-3').click();
  await expect(page.getByTestId('ar-answer')).toHaveText('Regular expression: a* + a*bb*');
  await expect(page.getByTestId('ar-line').nth(4)).toHaveText('The language is the sum over the accepting states q1, q2.');
  await both(page, '/lab/arden two accepting', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ar-text').fill('start: A\naccept: B\nA a -> A\nA eps -> B');
  await expect(page.getByTestId('ar-error')).toContainText("Arden's method here needs an automaton without ε-moves.");
  await expect(page.getByTestId('ar-answer')).toHaveText('Regular expression: a* + a*bb*');
  await page.getByTestId('ar-text').fill('start: A\naccept: A\nA a -> A');
  await expect(page.getByTestId('ar-error')).toHaveCount(0);
  await expect(page.getByTestId('ar-answer')).toHaveText('Regular expression: a*');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=arden&seed=7');
  const set = practiceSet(7, 5, ['arden']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText("Arden's theorem");
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
