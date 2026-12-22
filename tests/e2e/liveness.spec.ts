import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The live-variable analysis lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Live-variable analysis lab: passes, final sets, dead code, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('backward data flow');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 488');
  await page.getByTestId('lab-live-variable').click();
  await expect(page).toHaveURL(/\/lab\/liveness$/);

  await expect(page.getByTestId('lv-answer')).toHaveText('IN and OUT settle after 2 passes (pass 3 changes nothing). At most 3 variables are live at once (first at line 2), so keeping them all in registers needs 3. No assignment is dead.');
  await expect(page.getByTestId('lab-note')).toHaveText('Pass 1: IN or OUT changed on lines 1, 2, 3, 4, 5, 7.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Pass 2: IN or OUT changed on lines 3, 4, 5, 6.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Pass 3: nothing changed, so the sets are final.');
  await expect(page.getByTestId('lv-pass')).toHaveText('Live on entry (IN) after pass 3');
  await expect(page.getByTestId('lv-table')).toContainText('if i > n goto 7');
  await both(page, '/lab/liveness loop', findings);

  await page.getByTestId('lv-example-1').click();
  await expect(page.getByTestId('lv-answer')).toHaveText('IN and OUT settle after 1 pass (pass 2 changes nothing). At most 4 variables are live at once (first at line 1), so keeping them all in registers needs 4. Dead assignment: line 3 (t3).');
  await both(page, '/lab/liveness dead temporary', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('lv-code').fill('a = b ^ c');
  await expect(page.getByTestId('lv-error')).toHaveText('Line 1: "a = b ^ c" is not understood. Use x = y op z, x = y, goto N, if x < y goto N or return x. Showing the last answer that worked.');
  await expect(page.getByTestId('lv-answer')).toContainText('Dead assignment: line 3 (t3).');
  await page.getByTestId('lv-code').fill('x = a + b\ny = x * 2\nz = y + x');
  await expect(page.getByTestId('lv-error')).toHaveCount(0);
  await expect(page.getByTestId('lv-answer')).toContainText('Dead assignment: line 3 (z).');
  await page.getByTestId('lv-exit').fill('z');
  await expect(page.getByTestId('lv-answer')).toHaveText('IN and OUT settle after 1 pass (pass 2 changes nothing). At most 2 variables are live at once (first at line 1), so keeping them all in registers needs 2. No assignment is dead.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=liveness&seed=7');
  const set = practiceSet(7, 5, ['liveness']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Live-variable analysis');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
