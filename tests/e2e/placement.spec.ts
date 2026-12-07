import { expect, test, type Page } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

// Placement prep works without AI: aptitude sets are made on the device, interview answers can be
// checked against their key points offline, DSA progress and the roadmap are local.
/** Lets the local database finish saving before a full page load. */
const settle = (page: Page) => page.waitForTimeout(900);

test.beforeEach(async ({ page }) => {
  page.on('dialog', (d) => void d.accept());
});

test('placement: aptitude set → quiz player, interview answer checked offline, DSA hints and solve, roadmap → planner', async ({ page }) => {
  const findings: Finding[] = [];
  // No AI for this test: marking falls back to the key-point check.
  await page.route('**/api/ai/**', (r) => r.abort('internetdisconnected'));
  await onboard(page);
  await settle(page);
  await page.goto('/tools');
  await page.getByText('Placement prep').click();
  await expect(page).toHaveURL(/\/placement$/);
  await audit(page, '/placement', 'light', findings);

  // Aptitude: five percentage questions in the normal quiz player.
  await page.getByTestId('placement-aptitude').click();
  await page.getByTestId('apt-percentages').click();
  await page.getByText('5', { exact: true }).click();
  await audit(page, '/placement/aptitude', 'light', findings);
  await page.getByTestId('apt-start').click();
  await expect(page).toHaveURL(/\/quiz\//);
  await expect(page.getByText('Aptitude · Percentages').last()).toBeVisible();
  await page.getByTestId('start-quiz').click();
  for (let i = 0; i < 5; i++) {
    await expect(page.getByText(/What is \d+(\.\d+)?% of \d+\?/)).toBeVisible();
    await page.getByTestId('option-0').click();
    await page.getByTestId('check-answer').click();
    await expect(page.getByText(/% of \d+ = \d+ × /)).toBeVisible(); // worked explanation
    await page.getByTestId('next-question').click();
  }
  await settle(page);
  await page.goto('/placement/aptitude');
  await expect(page.getByTestId('apt-set')).toContainText(/5 questions · best \d+%/);

  // Interview: OS deadlock question, answered and checked against its key points without AI.
  await settle(page);
  await page.goto('/placement/interview');
  await page.getByTestId('interview-topic-os').click();
  await audit(page, '/placement/interview', 'light', findings);
  await page.getByText('What is a deadlock? What are the necessary conditions for it?').click();
  await expect(page).toHaveURL(/\/written\//);
  await expect(page.getByText('Peek at marking points')).toBeVisible();
  await expect(page.getByText('Circular wait')).toHaveCount(0); // hidden until the student peeks
  await expect(page.getByTestId('voice-start')).toBeVisible(); // viva: answer aloud
  await page.getByTestId('written-answer').fill('A deadlock is when processes wait forever for resources held by each other. It needs mutual exclusion, hold and wait, no preemption and circular wait.');
  await page.getByTestId('written-mark').click();
  await expect(page.getByTestId('written-total')).toBeVisible();
  await settle(page);
  await page.goto('/placement/interview');
  await page.getByTestId('interview-topic-os').click();
  await expect(page.getByTestId('interview-question').filter({ hasText: 'deadlock' })).toContainText(/best \d\/4/);

  // DSA: hints one at a time, ask the mentor, mark solved.
  await settle(page);
  await page.goto('/placement/dsa');
  await expect(page.getByTestId('dsa-count')).toHaveText('0 of 24 solved');
  await audit(page, '/placement/dsa', 'light', findings);
  await page.getByText('Pair with a given sum').click();
  await expect(page.getByTestId('dsa-hint')).toHaveCount(0);
  await page.getByTestId('dsa-next-hint').click();
  await page.getByTestId('dsa-next-hint').click();
  await expect(page.getByTestId('dsa-hint')).toHaveCount(2);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, '/placement/dsa/[id]', 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.getByTestId('dsa-mentor').click();
  await expect(page).toHaveURL(/\/code/);
  await expect(page.getByLabel('What do you want to know? (optional)')).toHaveValue(/^Practice problem "Pair with a given sum"/);
  await page.goBack();
  await page.getByTestId('dsa-solved').click();
  await expect(page.getByTestId('dsa-reopen')).toBeVisible();
  await settle(page);
  await page.goto('/placement/dsa');
  await expect(page.getByTestId('dsa-count')).toHaveText('1 of 24 solved');
  await expect(page.getByTestId('dsa-problem').filter({ hasText: 'Pair with a given sum' })).toContainText('Solved with 2 hints');

  // Roadmap: a too-short plan is flagged; a normal plan goes into the planner once.
  await settle(page);
  await page.goto('/placement/roadmap');
  await page.getByTestId('roadmap-weeks-2').click();
  await expect(page.getByTestId('roadmap-warning')).toContainText('too short');
  await page.getByTestId('roadmap-weeks-4').click();
  await expect(page.getByTestId('roadmap-warning')).toHaveCount(0);
  await expect(page.getByTestId('roadmap-week')).toHaveCount(4);
  await audit(page, '/placement/roadmap', 'light', findings);
  await page.getByTestId('roadmap-add').click();
  await expect(page.getByText(/Added 20 tasks to your planner/)).toBeVisible();
  await page.getByTestId('roadmap-add').click();
  await expect(page.getByText('These tasks are already in your planner')).toBeVisible();
  await settle(page);
  await page.goto('/planner');
  await expect(page.getByText(/Placement · DSA:/).first()).toBeVisible();

  expect(findings).toEqual([]);
});

test('placement: timed aptitude mock with section cut-offs, and the weekly goal on Progress', async ({ page }) => {
  const findings: Finding[] = [];
  await page.route('**/api/**', (r) => r.abort()); // works offline
  await onboard(page);
  await page.goto('/placement');
  await page.getByTestId('placement-mock').click();
  await expect(page).toHaveURL(/\/placement\/mock$/);
  await expect(page.getByText('No tests yet')).toBeVisible();
  await page.getByTestId('aptmock-quick').click();
  await page.getByTestId('aptmock-neg-0.25').click();
  await page.getByTestId('aptmock-cutoff-40').click();
  await expect(page.getByText(/5 questions each in Arithmetic, Money, Reasoning, one timer of 20 minutes/)).toBeVisible();
  await audit(page, '/placement/mock', 'light', findings);
  await page.getByTestId('aptmock-start').click();
  await expect(page.getByRole('timer')).toHaveAccessibleName(/Time left (20:00|19:5\d)/);

  // A second start while one runs offers to resume it instead.
  await page.goto('/placement/mock');
  await expect(page.getByTestId('aptmock-resume')).toBeVisible();
  await page.getByTestId('aptmock-resume').click();

  // Answer one question, then submit: every section is below a 40% cut-off.
  await page.getByRole('radio').first().click();
  await page.getByTestId('mock-submit').click();
  await expect(page.getByRole('heading', { name: 'Mock exam results' })).toBeVisible();
  await expect(page.getByTestId('aptmock-sections')).toContainText('Section cut-off 40%');
  await expect(page.getByTestId('aptmock-sections')).toContainText('Not cleared');
  for (const s of ['Arithmetic', 'Money', 'Reasoning']) await expect(page.getByTestId(`aptmock-section-${s}`)).toContainText('/5 marks');
  await expect(page.getByText('By section', { exact: true })).toBeVisible();
  await audit(page, '/mock/[id] (aptitude results)', 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, '/mock/[id] (aptitude results)', 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });

  // Listed on the setup screen and counted on the hub.
  await page.goto('/placement/mock');
  await expect(page.getByTestId('aptmock-past')).toContainText('Not cleared');
  await page.goto('/placement');
  await expect(page.getByTestId('placement-mock')).toContainText('1 taken · 0 cleared');

  // Weekly goal: shown on Progress and adjustable in 30-minute steps.
  await page.goto('/progress');
  const status = page.getByTestId('weekly-goal-status');
  await expect(status).toContainText(/of \d/);
  const before = (await status.textContent()) ?? '';
  await page.getByTestId('weekly-goal-more').click();
  await expect(status).not.toHaveText(before);
  await expect(page.getByTestId('weekly-goal')).toContainText('Reaching it earns +150 XP once a week');
  await audit(page, '/progress (weekly goal)', 'light', findings);

  expect(findings).toEqual([]);
});
