import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The priority inversion lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Priority inversion lab: no protocol, inheritance, ceiling, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('inheritance');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 528');
  await page.getByTestId('lab-priority').click();
  await expect(page).toHaveURL(/\/lab\/priinv$/);

  await expect(page.getByTestId('pi-answer')).toHaveText('No protocol: H finishes at t = 11, a response time of 8, after 5 units of priority inversion.');
  await expect(page.getByTestId('pi-ceiling')).toHaveText('Ceiling of R = 3, the highest priority of the tasks that use it.');
  await expect(page.getByTestId('lab-note')).toHaveText('t = 0: L arrives. L runs.');
  for (let i = 0; i < 4; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('t = 4: H needs R, held by L, so it waits. M runs. Priority inversion: H is more urgent but waiting.');
  await both(page, '/lab/priinv no protocol', findings);

  await page.getByTestId('pi-protocol-pip').click();
  await expect(page.getByTestId('pi-answer')).toHaveText('Priority inheritance: H finishes at t = 8, a response time of 5, after 2 units of priority inversion.');
  for (let i = 0; i < 4; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('t = 4: H needs R, held by L, so it waits. L runs inside R at priority 3 (base 1), inherited from H. Priority inversion: M and H are more urgent but waiting.');
  await both(page, '/lab/priinv inheritance', findings);

  await page.getByTestId('pi-example-2').click();
  await expect(page.getByTestId('pi-answer')).toHaveText('Priority ceiling: H finishes at t = 7, a response time of 4, after 1 unit of priority inversion.');
  await page.getByTestId('pi-example-3').click();
  await expect(page.getByTestId('pi-answer')).toHaveText('No protocol: H finishes at t = 10, a response time of 7, after 5 units of priority inversion.');
  await both(page, '/lab/priinv two medium tasks', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('pi-tasks').fill('A 2 0 N; B 2 1 R');
  await expect(page.getByTestId('pi-error')).toHaveText('Two tasks have priority 2. Give every task a different priority. Showing the last answer that worked.');
  await expect(page.getByTestId('pi-answer')).toContainText('H finishes at t = 10');
  await page.getByTestId('pi-tasks').fill('A 2 2 RN; B 1 0 N');
  await expect(page.getByTestId('pi-error')).toHaveCount(0);
  await expect(page.getByTestId('pi-answer')).toHaveText('No protocol: A finishes at t = 4, a response time of 2, after 0 units of priority inversion.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=priinv&seed=7');
  const set = practiceSet(7, 5, ['priinv']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Priority inversion');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
