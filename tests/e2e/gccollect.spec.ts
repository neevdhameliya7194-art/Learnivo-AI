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

test('Garbage collection lab: mark and sweep, copying, reference counts, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('cheney');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 665');
  await page.getByTestId('lab-garbage').click();
  await expect(page).toHaveURL(/\/lab\/gccollect$/);

  await expect(page.getByTestId('gc-answer')).toHaveText('Reachable: A, B, D, E (6 words). Garbage: C, F, G (6 words). Mark–sweep leaves 2 separate holes; the largest has 3 words.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Take A from the stack. Newly marked: B, D. Stack: B D.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Sweep: G is not marked. Free word 11.');
  await both(page, '/lab/gccollect mark and sweep', findings);

  await page.getByTestId('gc-mode-copy').click();
  await expect(page.getByTestId('gc-answer')).toContainText('Copying moves 6 words and leaves one free block of 6 words.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Scan the copy of A. Copy B to 2, D to 3. Its pointers now hold the new addresses.');
  await both(page, '/lab/gccollect copying', findings);

  await page.getByTestId('gc-mode-count').click();
  await expect(page.getByTestId('gc-answer')).toContainText('Reference counting never frees C, F (5 words).');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Nothing points to G: free its 1 word. Its pointers go too: E = 1.');
  await both(page, '/lab/gccollect counting', findings);
  await page.getByTestId('gc-example-1').click();
  await expect(page.getByTestId('gc-answer')).toHaveText('Reachable: A, B (5 words). Garbage: C, D, E (7 words). Reference counting frees all of it.');

  // Mistakes keep the last answer.
  await page.getByTestId('gc-roots').fill('Q');
  await expect(page.getByTestId('gc-error')).toHaveText('The root Q is not one of the objects. Showing the last answer that worked.');
  await expect(page.getByTestId('gc-answer')).toContainText('Garbage: C, D, E (7 words)');
  await page.getByTestId('gc-roots').fill('C');
  await expect(page.getByTestId('gc-error')).toHaveCount(0);
  await expect(page.getByTestId('gc-answer')).toHaveText('Reachable: B, C, D, E (9 words). Garbage: A (3 words). Reference counting frees all of it.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=gccollect&seed=7');
  const set = practiceSet(7, 5, ['gccollect']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Garbage collection');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
