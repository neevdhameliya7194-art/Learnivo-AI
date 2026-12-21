import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The working-set lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Working-set lab: the window, sizes, faults, thrashing, tapping a time, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('thrashing');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 483');
  await page.getByTestId('lab-working-set').click();
  await expect(page).toHaveURL(/\/lab\/workingset$/);

  await expect(page.getByTestId('ws-answer')).toHaveText('WS(10) = {1, 2, 5, 6, 7}, WSS = 5. Peak 7, average 4.351, 10 faults with working-set replacement; more than 4 frames needed at 15 times.');
  await expect(page.getByTestId('ws-steps')).toContainText('Working-set replacement faults when a page was not used in the previous 10 references: 10 faults (at t = 1, 2, 3, 4, 5, 12, 13, 14, 27, 29).');
  await expect(page.getByTestId('ws-window')).toHaveText('WS(10, 10) = {1, 2, 5, 6, 7}: 5 frames needed.');
  // Tap time 26: the second locality.
  await page.getByTestId('ws-ref-26').click();
  await expect(page.getByTestId('ws-t')).toHaveValue('26');
  await expect(page.getByTestId('ws-window')).toHaveText('WS(26, 10) = {3, 4}: 2 frames needed.');
  await expect(page.getByTestId('ws-steps')).toContainText('WS(26, 10) looks at references 17 to 26: 3 4 4 4 3 4 3 4 4 4.');
  await both(page, '/lab/workingset textbook', findings);

  await page.getByTestId('ws-example-1').click();
  await expect(page.getByTestId('ws-answer')).toHaveText('WS(9) = {1, 2, 3}, WSS = 3. Peak 4, average 2.647, 5 faults with working-set replacement; more than 3 frames needed at 2 times.');
  await page.getByTestId('ws-ref-11').click();
  await expect(page.getByTestId('ws-window')).toHaveText('WS(11, 4) = {2, 3, 4, 5}: 4 frames needed.');
  await expect(page.getByTestId('ws-steps')).toContainText('With 3 frames the working set does not fit at 2 times (t = 10, 11): give more frames or suspend a process, or it thrashes.');
  await both(page, '/lab/workingset new phase', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ws-example-2').click();
  await expect(page.getByTestId('ws-answer')).toHaveText('WS(6) = {1, 3, 4}, WSS = 3. Peak 3, average 2.182, 6 faults with working-set replacement; more than 2 frames needed at 4 times.');
  await page.getByTestId('ws-t').fill('12');
  await expect(page.getByTestId('ws-error')).toContainText('The time t must be a whole number from 1 to 11 (one per reference). Showing the last answer that worked.');
  await expect(page.getByTestId('ws-answer')).toContainText('WS(6) = {1, 3, 4}');
  await page.getByTestId('ws-t').fill('6');
  await page.getByTestId('ws-frames').fill('3');
  await expect(page.getByTestId('ws-error')).toHaveCount(0);
  await expect(page.getByTestId('ws-answer')).toHaveText('WS(6) = {1, 3, 4}, WSS = 3. Peak 3, average 2.182, 6 faults with working-set replacement; 3 frames are always enough.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=workingset&seed=7');
  const set = practiceSet(7, 5, ['workingset']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Working-set model');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
