import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The available expressions lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Available expressions lab: common subexpressions, a loop that needs a second pass, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('available expressions');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 575');
  await page.getByTestId('lab-available').click();
  await expect(page).toHaveURL(/\/lab\/availexpr$/);

  await expect(page.getByTestId('ae-answer')).toHaveText('2 expressions; IN and OUT settle after 1 pass (pass 2 changes nothing). Already available, so the earlier value can be reused: b + c at line 2, a - d at line 5.');
  await expect(page.getByTestId('ae-exprs')).toHaveText('e1: b + c, e2: a - d');
  await expect(page.getByTestId('lab-note')).toHaveText('Pass 1: IN or OUT changed on lines 1, 2, 3, 4.');
  await expect(page.getByTestId('ae-redundant-0')).toHaveText('Line 2: b + c (e1) is already available. Save it in a temporary where it is computed and reuse it here.');
  await expect(page.getByTestId('ae-redundant-1')).toContainText('Line 5: a - d (e2)');
  await both(page, '/lab/availexpr common subexpression', findings);

  // The loop: pass 1 still thinks 4 * i reaches line 2; the back edge removes it in pass 2.
  await page.getByTestId('ae-example-2').click();
  await expect(page.getByTestId('ae-answer')).toHaveText('3 expressions; IN and OUT settle after 2 passes (pass 3 changes nothing). No line recomputes an available expression.');
  await expect(page.getByTestId('ae-exprs')).toHaveText('e1: 4 * i, e2: a + u, e3: i + 1');
  await expect(page.getByTestId('lab-note')).toHaveText('Pass 1: IN or OUT changed on lines 1, 2, 3, 4, 5, 6, 7.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Pass 2: IN or OUT changed on line 2.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Pass 3: nothing changed, so the sets are final.');
  await expect(page.getByTestId('ae-pass')).toHaveText('Expressions available at the start of each line (IN) after pass 3');
  await expect(page.getByTestId('ae-redundant-none')).toBeVisible();
  await both(page, '/lab/availexpr loop', findings);

  await page.getByTestId('ae-example-1').click();
  await expect(page.getByTestId('ae-answer')).toHaveText('1 expression; IN and OUT settle after 1 pass (pass 2 changes nothing). Already available, so the earlier value can be reused: a * b at line 5.');

  // Mistakes keep the last answer.
  await page.getByTestId('ae-code').fill('x = a + b\ngoto 9');
  await expect(page.getByTestId('ae-error')).toHaveText('Line 2: "goto 9" must name a line number from 1 to 2. Showing the last answer that worked.');
  await expect(page.getByTestId('ae-answer')).toContainText('a * b at line 5.');
  await page.getByTestId('ae-code').fill('a = x + y\nb = x + y');
  await expect(page.getByTestId('ae-error')).toHaveCount(0);
  await expect(page.getByTestId('ae-answer')).toHaveText('1 expression; IN and OUT settle after 1 pass (pass 2 changes nothing). Already available, so the earlier value can be reused: x + y at line 2.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=availexpr&seed=7');
  const set = practiceSet(7, 5, ['availexpr']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Available expressions');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
