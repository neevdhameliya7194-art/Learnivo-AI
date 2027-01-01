import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The very busy expressions lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Very busy expressions lab: backward passes, hoisting, a loop, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('hoisting');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 832');
  await page.getByTestId('lab-very').click();
  await expect(page).toHaveURL(/\/lab\/verybusy$/);

  await expect(page.getByTestId('vb-answer')).toHaveText('2 expressions; IN and OUT settle after 1 pass (pass 2 changes nothing). Very busy just after a branch, so worth computing once before it: a + b and a - b at line 1.');
  await expect(page.getByTestId('vb-exprs')).toHaveText('e1: a + b, e2: a - b');
  await expect(page.getByTestId('lab-note')).toHaveText('Pass 1: IN or OUT changed on lines 2, 3, 4, 5, 6.');
  await expect(page.getByTestId('vb-hoist-0')).toHaveText('Line 1: a + b (e1) is very busy after this branch. Compute it once into a temporary just before line 1 and use the temporary on both sides.');
  await expect(page.getByTestId('vb-hoist-1')).toContainText('Line 1: a - b (e2)');
  await expect(page.getByTestId('vb-table')).toContainText('2 4');
  await both(page, '/lab/verybusy both branches', findings);

  // The loop: pass 1 still lets i + b through the back edge; pass 2 removes it.
  await page.getByTestId('vb-example-2').click();
  await expect(page.getByTestId('vb-answer')).toHaveText('2 expressions; IN and OUT settle after 2 passes (pass 3 changes nothing). No expression is very busy just after a branch, so nothing can be hoisted.');
  await expect(page.getByTestId('vb-exprs')).toHaveText('e1: i - 1, e2: i + b');
  await expect(page.getByTestId('lab-note')).toHaveText('Pass 1: IN or OUT changed on lines 1, 2, 3, 4.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Pass 2: IN or OUT changed on lines 1, 2.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Pass 3: nothing changed, so the sets are final.');
  await expect(page.getByTestId('vb-pass')).toHaveText('Expressions very busy at the start of each line (IN) after pass 3');
  await expect(page.getByTestId('vb-hoist-none')).toBeVisible();
  await both(page, '/lab/verybusy loop', findings);

  await page.getByTestId('vb-example-1').click();
  await expect(page.getByTestId('vb-answer')).toHaveText('1 expression; IN and OUT settle after 1 pass (pass 2 changes nothing). No expression is very busy just after a branch, so nothing can be hoisted.');

  // Mistakes keep the last answer.
  await page.getByTestId('vb-code').fill('x = a + b\ngoto 9');
  await expect(page.getByTestId('vb-error')).toHaveText('Line 2: "goto 9" must name a line number from 1 to 2. Showing the last answer that worked.');
  await expect(page.getByTestId('vb-answer')).toContainText('1 expression; IN and OUT settle after 1 pass');
  await page.getByTestId('vb-code').fill('x = a + b\nif x > 0 goto 1\ngoto 1');
  await expect(page.getByTestId('vb-error')).toHaveCount(0);
  await expect(page.getByTestId('vb-answer')).toHaveText('1 expression; IN and OUT settle after 0 passes (pass 1 changes nothing). No expression is very busy just after a branch, so nothing can be hoisted. Lines 1, 2, 3 can never reach the end of the program, so every expression counts as very busy there.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=verybusy&seed=7');
  const set = practiceSet(7, 5, ['verybusy']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Very busy expressions');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
