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

test('Backpatching lab: conditions, steps, loop with if–else, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('truelist');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 510');
  await page.getByTestId('lab-backpatching').click();
  await expect(page).toHaveURL(/\/lab\/backpatch$/);

  await expect(page.getByTestId('bp-answer')).toHaveText('One pass gives 7 instructions, with 6 jump targets backpatched.');
  await expect(page.getByTestId('bp-code')).toContainText('104: if x != y goto 106');
  await expect(page.getByTestId('bp-code')).toContainText('103: goto 107');
  await expect(page.getByTestId('lab-note')).toHaveText('x < 100: write two jumps with empty targets. truelist = {100}, falselist = {101}.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('backpatch({102}, 104): if the left side of && is true, test the right side.');
  await both(page, '/lab/backpatch condition', findings);

  await page.getByTestId('bp-example-3').click();
  await expect(page.getByTestId('bp-answer')).toHaveText('One pass gives 8 instructions, with 5 jump targets backpatched.');
  await expect(page.getByTestId('bp-line').nth(1)).toHaveText('6 jumps, of which 5 were filled in later; the one going back to a loop test was known at once.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('backpatch({101}, 108): the program ends here.');
  await both(page, '/lab/backpatch loop', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('bp-text').fill('if (a < b) x = 1');
  await expect(page.getByTestId('bp-error')).toHaveText('";" is missing after an assignment at the end. Showing the last answer that worked.');
  await expect(page.getByTestId('bp-answer')).toHaveText('One pass gives 8 instructions, with 5 jump targets backpatched.');
  await page.getByTestId('bp-text').fill('if (a < b) x = 1;');
  await expect(page.getByTestId('bp-error')).toHaveCount(0);
  await expect(page.getByTestId('bp-answer')).toHaveText('One pass gives 3 instructions, with 2 jump targets backpatched.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=backpatch&seed=7');
  const set = practiceSet(7, 5, ['backpatch']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Backpatching jumps');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
