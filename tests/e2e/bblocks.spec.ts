import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The basic blocks lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('basic blocks lab: textbook matrix code, if-else, while loop, dead code, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('dominators');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 148');
  await page.getByTestId('lab-basic').click();
  await expect(page).toHaveURL(/\/lab\/bblocks$/);

  await expect(page.getByTestId('bb-answer')).toHaveText('6 basic blocks and 8 edges between them. 3 loops, headed by B2, B3 and B6.');
  await expect(page.getByTestId('bb-leaders')).toHaveText('Leaders: lines 1, 2, 3, 10, 12, 13.');
  await expect(page.getByTestId('bb-loop-1')).toHaveText('Loop headed by B2: B2, B3, B4.');
  await expect(page.getByTestId('bb-leader-table')).toContainText('the target of the jump on line 11');
  await expect(page.getByTestId('bb-blocks')).toContainText('13–17');
  await expect(page.getByTestId('bb-dom')).toContainText('B1, B2, B3, B4');
  await both(page, '/lab/bblocks matrix', findings);

  await page.getByTestId('bb-example-1').click();
  await expect(page.getByTestId('bb-answer')).toHaveText('4 basic blocks and 4 edges between them. No loops.');
  await expect(page.getByTestId('bb-leaders')).toHaveText('Leaders: lines 1, 3, 5, 6.');
  await page.getByTestId('bb-example-2').click();
  await expect(page.getByTestId('bb-answer')).toHaveText('4 basic blocks and 4 edges between them. One loop, headed by B2.');
  await expect(page.getByTestId('bb-leaders')).toHaveText('Leaders: lines 1, 3, 4, 7.');
  await page.getByTestId('bb-example-3').click();
  await expect(page.getByTestId('bb-answer')).toHaveText('3 basic blocks and 2 edges between them. No loops. B2 can never run.');
  await expect(page.getByTestId('bb-dom')).toContainText('never runs');
  await both(page, '/lab/bblocks dead code', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('bb-text').fill('x = 1\ngoto 9');
  await expect(page.getByTestId('bb-error')).toContainText('Line 2 jumps to line 9, but there are only 2 lines.');
  await expect(page.getByTestId('bb-answer')).toHaveText('3 basic blocks and 2 edges between them. No loops. B2 can never run.');
  await page.getByTestId('bb-text').fill('a = 1\nif a < 2 goto 1\nb = 2');
  await expect(page.getByTestId('bb-error')).toHaveCount(0);
  await expect(page.getByTestId('bb-answer')).toHaveText('2 basic blocks and 2 edges between them. One loop, headed by B1.');
  await page.getByTestId('bb-text').fill('if a < b then x = 1');
  await expect(page.getByTestId('bb-error')).toContainText('Line 1: an if needs a goto, such as "if a < b goto 7".');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=bblocks&seed=7');
  const set = practiceSet(7, 5, ['bblocks']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Basic blocks and flow graphs');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
