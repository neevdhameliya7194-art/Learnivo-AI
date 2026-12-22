import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The reaching definitions lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Reaching definitions lab: textbook loop pass by pass, use–def chains, constants, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('reaching');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 548');
  await page.getByTestId('lab-reaching').click();
  await expect(page).toHaveURL(/\/lab\/reachdef$/);

  await expect(page.getByTestId('rd-answer')).toHaveText('7 definitions; IN and OUT settle after 2 passes (pass 3 changes nothing). More than one value can reach i at line 4, j at line 5.');
  await expect(page.getByTestId('rd-defs')).toHaveText('d1: line 1 (i), d2: line 2 (j), d3: line 3 (a), d4: line 4 (i), d5: line 5 (j), d6: line 7 (a), d7: line 8 (i)');
  await expect(page.getByTestId('lab-note')).toHaveText('Pass 1: IN or OUT changed on lines 1, 2, 3, 4, 5, 6, 7, 8, 9.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Pass 2: IN or OUT changed on lines 4, 5, 6, 7.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Pass 3: nothing changed, so the sets are final.');
  await expect(page.getByTestId('rd-pass')).toHaveText('Definitions reaching each line (IN) after pass 3');
  await expect(page.getByTestId('rd-table')).toContainText('d1 d2 d3 d5 d6 d7');
  await expect(page.getByTestId('rd-use-3')).toHaveText('i at line 4 ← d1, d7');
  await expect(page.getByTestId('rd-use-0')).toHaveText('m at line 1 ← entry value');
  await both(page, '/lab/reachdef textbook loop', findings);

  await page.getByTestId('rd-example-1').click();
  await expect(page.getByTestId('rd-answer')).toHaveText('3 definitions; IN and OUT settle after 1 pass (pass 2 changes nothing). More than one value can reach x at line 5.');
  await expect(page.getByTestId('rd-use-2')).toHaveText('x at line 5 ← d1, d2');
  await page.getByTestId('rd-example-3').click();
  await expect(page.getByTestId('rd-use-0')).toHaveText('x at line 2 ← d1 (constant 5)');
  await both(page, '/lab/reachdef constants', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('rd-code').fill('x = 1\ngoto 9');
  await expect(page.getByTestId('rd-error')).toHaveText('Line 2: "goto 9" must name a line number from 1 to 2. Showing the last answer that worked.');
  await expect(page.getByTestId('rd-answer')).toContainText('Constant to propagate: x at line 2 is 5.');
  await page.getByTestId('rd-code').fill('x = 7\ny = x + 1');
  await expect(page.getByTestId('rd-error')).toHaveCount(0);
  await expect(page.getByTestId('rd-answer')).toHaveText('2 definitions; IN and OUT settle after 1 pass (pass 2 changes nothing). Every use is reached by exactly one value. Constant to propagate: x at line 2 is 7.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=reachdef&seed=7');
  const set = practiceSet(7, 5, ['reachdef']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Reaching definitions');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
