import { expect, test } from '@playwright/test';
import { audit, onboard, sampleIds, type Finding } from './helpers';

// The focus timer needs no AI and no internet: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('focus timer: start from a task → pause → finish → logged with XP → break → next round → end early', async ({ page }) => {
  const findings: Finding[] = [];
  // A controllable clock: time is moved forward by the test instead of waiting 25 minutes.
  await page.clock.install({ time: new Date('2026-12-08T10:00:00') });
  await onboard(page);

  // A planner task to focus on.
  await page.goto('/task');
  await page.getByTestId('task-title').fill('DBMS assignment 3');
  await page.getByTestId('save-task').click();
  // The app writes to its local database a moment after saving. Wait until the task
  // is really stored before loading another page, or the reload can lose it.
  await expect.poll(async () => (await sampleIds(page)).tasks ?? null, { timeout: 15_000 }).not.toBeNull();

  await page.goto('/tools');
  await page.getByText('Focus timer').click();
  await expect(page).toHaveURL(/\/focus$/);
  await expect(page.getByTestId('focus-today')).toHaveText('No focus sessions yet today.');
  await audit(page, '/focus (idle)', 'light', findings);

  // Custom lengths are checked.
  await page.getByTestId('focus-preset-custom').click();
  await page.getByTestId('focus-custom-focus').fill('3');
  await page.getByTestId('focus-start').click();
  await expect(page.getByTestId('focus-error')).toContainText('Focus time must be a whole number of minutes from 5 to 120.');

  await page.getByTestId('focus-preset-classic').click();
  await page.getByTestId('focus-task').filter({ hasText: 'DBMS assignment 3' }).click();
  await page.getByTestId('focus-start').click();
  await expect(page.getByTestId('focus-clock')).toHaveText(/^2[45]:\d\d$/);
  await expect(page.getByTestId('focus-current-label')).toHaveText('DBMS assignment 3');
  await expect(page.getByTestId('focus-hint')).toHaveText('25 minutes of focus, then a 5-minute break.');
  await audit(page, '/focus (running)', 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, '/focus (running)', 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });

  // Ten minutes in, pause for an hour: the paused time is not counted.
  await page.clock.runFor('10:00');
  await expect(page.getByTestId('focus-clock')).toHaveText(/^1[45]:\d\d$/);
  await page.getByTestId('focus-pause').click();
  const frozen = await page.getByTestId('focus-clock').textContent();
  await page.clock.runFor('01:00:00');
  await expect(page.getByTestId('focus-clock')).toHaveText(frozen!);
  await expect(page.getByText('Paused', { exact: true })).toBeVisible();

  // The timer survives a reload.
  await page.reload();
  await expect(page.getByTestId('focus-clock')).toHaveText(frozen!);
  await page.getByTestId('focus-resume').click();
  await page.clock.runFor('15:05');

  // Finished: logged in full with XP, and the break is running.
  await expect(page.getByTestId('focus-result')).toContainText('Focus session complete');
  await expect(page.getByTestId('focus-result')).toContainText('+10 XP');
  await expect(page.getByTestId('focus-result-text')).toHaveText('25 min of focus logged for “DBMS assignment 3”.');
  await expect(page.getByTestId('focus-today')).toHaveText('Today: 1 session · 25 min');
  await expect(page.getByTestId('focus-goal')).toContainText('Weekly study goal: 25 min of');
  await expect(page.getByText('Break', { exact: true })).toBeVisible();
  await expect(page.getByTestId('focus-clock')).toHaveText(/^[45]:\d\d$/);

  // Mark the task done from here; its 25 minutes are not logged a second time.
  await page.getByTestId('focus-task-done').click();
  await expect(page.getByText('Task done', { exact: true })).toBeVisible();
  await expect(page.getByTestId('focus-goal')).toContainText('Weekly study goal: 25 min of');

  // After the break nothing starts by itself.
  await page.clock.runFor('05:05');
  await expect(page.getByText('Break over', { exact: true })).toBeVisible();
  await expect(page.getByTestId('focus-hint')).toContainText('Nothing starts by itself');
  await expect(page.getByTestId('focus-today')).toHaveText('Today: 1 session · 25 min');

  // Next round, ended early after 12 minutes: logged, no XP.
  await page.getByTestId('focus-next').click();
  await expect(page.getByText('1 session done', { exact: true })).toBeVisible();
  await page.clock.runFor('12:10');
  await page.getByTestId('focus-stop').click();
  await expect(page.getByTestId('focus-result')).toContainText('Session ended early');
  await expect(page.getByTestId('focus-result-text')).toContainText('12 min of focus logged');
  await expect(page.getByTestId('focus-result-text')).toContainText('XP is given for sessions that run to the end.');
  await expect(page.getByTestId('focus-today')).toHaveText('Today: 2 sessions · 37 min');
  await expect(page.getByTestId('focus-start')).toBeVisible();

  // Ended in under 5 minutes: nothing logged.
  await page.getByTestId('focus-start').click();
  await page.clock.runFor('02:00');
  await page.getByTestId('focus-stop').click();
  await expect(page.getByTestId('focus-result-text')).toHaveText('Under 5 minutes of focus, so nothing was logged.');
  await expect(page.getByTestId('focus-today')).toHaveText('Today: 2 sessions · 37 min');
  await audit(page, '/focus (result)', 'light', findings);

  // Home has a shortcut.
  await page.goto('/');
  await page.getByRole('button', { name: 'Focus timer' }).click();
  await expect(page).toHaveURL(/\/focus$/);
  expect(findings).toEqual([]);
});
