import { expect, test, type Page } from '@playwright/test';
import { audit, onboard, sampleIds, waitForSample, type Finding } from './helpers';

// The syllabus tracker, the timetable and before-and-after need no AI and no internet.
test.use({ timezoneId: 'Asia/Kolkata' });
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
  page.on('dialog', (d) => void d.accept());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

const SYLLABUS = `CS8493 OPERATING SYSTEMS  L T P C 3 0 0 3
Course outcomes: CO1 explain the structure of an operating system
Unit 1: Introduction
Operating system functions, system calls, types of operating systems
Unit 2: Process management (9 hours)
Process states – PCB – CPU scheduling – threads
Text books: Silberschatz, Operating System Concepts`;

test('syllabus tracker: paste → checklist → tick topics → add a topic → revision plan → survives reload → delete', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/tools');
  await page.getByText('Syllabus tracker').click();
  await expect(page).toHaveURL(/\/syllabus$/);
  await expect(page.getByText('No syllabus yet')).toBeVisible();

  // Nothing pasted yet: the reason is given.
  await page.getByTestId('syllabus-title').fill('Operating Systems');
  await page.getByTestId('syllabus-save').click();
  await expect(page.getByTestId('syllabus-error')).toHaveText('Paste the syllabus text first.');

  await page.getByTestId('syllabus-text').fill(SYLLABUS);
  await expect(page.getByTestId('syllabus-preview')).toContainText('Found 7 topics in 2 units.');
  await expect(page.getByTestId('syllabus-preview')).toContainText('Book lists, outcomes and similar sections were left out.');
  await audit(page, '/syllabus (preview)', 'light', findings);
  await page.getByTestId('syllabus-save').click();
  await expect(page).toHaveURL(/\/syllabus\/[\w-]+$/);
  await expect(page.getByTestId('syllabus-progress')).toHaveText('0 of 7 topics done · 0 being learnt · 7 to do');
  await expect(page.getByTestId('syllabus-unit')).toHaveCount(2);
  await expect(page.getByTestId('syllabus-topic-name')).toHaveText(['Operating system functions', 'System calls', 'Types of operating systems', 'Process states', 'PCB', 'CPU scheduling', 'Threads']);

  // One tap: learning; another: done. Only done counts.
  await page.getByRole('button', { name: /^Operating system functions: To do\. Change to Learning$/ }).click();
  await expect(page.getByTestId('syllabus-topic-label').first()).toHaveText('Learning');
  await expect(page.getByTestId('syllabus-progress')).toHaveText('0 of 7 topics done · 1 being learnt · 6 to do');
  await expect(page.getByTestId('syllabus-upnext-topic').first()).toHaveText('Operating system functions');
  await page.getByRole('button', { name: /^Operating system functions: Learning\. Change to Done$/ }).click();
  await expect(page.getByTestId('syllabus-progress')).toHaveText('1 of 7 topics done · 0 being learnt · 6 to do');
  await expect(page.getByTestId('syllabus-percent')).toHaveText('14%');
  await expect(page.getByTestId('syllabus-upnext-topic').first()).toHaveText('System calls');
  await both(page, '/syllabus/[id]', findings);

  // A topic the syllabus missed is added to unit 1.
  await page.getByTestId('syllabus-unit-add').first().fill('Kernel and user mode');
  await page.getByTestId('syllabus-unit-add-save').first().click();
  await expect(page.getByTestId('syllabus-unit-progress').first()).toHaveText('1 of 4 done');
  await expect(page.getByTestId('syllabus-progress')).toHaveText('1 of 8 topics done · 0 being learnt · 7 to do');

  // A topic's actions open the tutor or the study pack for it.
  await page.getByTestId('syllabus-topic-name').nth(1).click();
  await expect(page.getByTestId('syllabus-topic-pack')).toBeVisible();
  await page.getByTestId('syllabus-topic-pack').click();
  await expect(page).toHaveURL(/\/create\?topic=System(\+|%20)calls/);
  await page.goBack();

  await page.reload();
  await expect(page.getByTestId('syllabus-progress')).toHaveText('1 of 8 topics done · 0 being learnt · 7 to do');

  // The revision plan starts from what is left.
  await page.getByTestId('syllabus-plan').click();
  await expect(page).toHaveURL(/\/exam/);
  // (The syllabus screen stays mounted underneath, so look for the plan's own controls.)
  await expect(page.getByRole('button', { name: 'Remove System calls' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Remove Kernel and user mode' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Remove Operating system functions' })).toHaveCount(0);
  await page.goBack();

  // The list shows progress; deleting asks first.
  await page.goto('/syllabus');
  await expect(page.getByTestId('syllabus-card-progress')).toHaveText('1 of 8 topics done (13%) · 2 units');
  await audit(page, '/syllabus (one)', 'light', findings);
  await page.getByTestId('syllabus-card').click();
  await page.getByTestId('syllabus-delete').click();
  await expect(page).toHaveURL(/\/syllabus$/);
  await expect(page.getByText('No syllabus yet')).toBeVisible();
  expect(findings).toEqual([]);
});

test('timetable: add classes → overlap warning → next class → mark attendance once → Home card → survives reload', async ({ page }) => {
  const findings: Finding[] = [];
  // Wednesday 9 December 2026, 9:30 am in India.
  await page.clock.setFixedTime(new Date('2026-12-09T04:00:00Z'));
  await onboard(page);
  await page.goto('/tools');
  await page.getByText('Class timetable').click();
  await expect(page).toHaveURL(/\/timetable$/);
  await expect(page.getByText('No classes yet')).toBeVisible();
  await audit(page, '/timetable (empty)', 'light', findings);

  // The form starts on today; a class that ends before it starts is explained.
  await page.getByTestId('tt-new-subject').fill('Operating Systems');
  await page.getByTestId('tt-new-start').fill('10');
  await page.getByTestId('tt-new-end').fill('9');
  await page.getByTestId('tt-new-save').click();
  await expect(page.getByTestId('tt-new-error')).toContainText('The class must end after it starts.');

  await page.getByTestId('tt-new-start').fill('9:00');
  await page.getByTestId('tt-new-end').fill('9:50');
  await page.getByTestId('tt-new-room').fill('B-204');
  await expect(page.getByTestId('tt-new-preview')).toHaveText('Wednesday, 9:00 am to 9:50 am (50 min)');
  await page.getByTestId('tt-new-save').click();
  await expect(page.getByTestId('tt-next-subject')).toHaveText('Operating Systems');
  await expect(page.getByTestId('tt-next-when')).toHaveText('now, until 9:50 am · B-204 · Lecture');

  // The form stays open for the next class, starting when the last one ended.
  await expect(page.getByTestId('tt-new-start')).toHaveValue('09:50');
  await page.getByTestId('tt-new-subject').fill('DBMS');
  await page.getByTestId('tt-new-start').fill('2:15');
  await page.getByTestId('tt-new-end').fill('3:05');
  await page.getByTestId('tt-new-kind-lab').click();
  await expect(page.getByTestId('tt-new-preview')).toHaveText('Wednesday, 2:15 pm to 3:05 pm (50 min)');
  await page.getByTestId('tt-new-save').click();

  // An overlapping class is saved with a warning.
  await page.getByTestId('tt-new-subject').fill('Computer Networks');
  await page.getByTestId('tt-new-start').fill('9:30');
  await page.getByTestId('tt-new-end').fill('10:20');
  await page.getByTestId('tt-new-save').click();
  await expect(page.getByText('Saved. It overlaps with Operating Systems (9:00 am to 9:50 am).')).toBeVisible();
  await expect(page.getByTestId('tt-slot-clash')).toHaveCount(2);

  // A Monday class, for the week view.
  await page.getByTestId('tt-new-day-0').click();
  await page.getByTestId('tt-new-subject').fill('Maths');
  await page.getByTestId('tt-new-start').fill('11');
  await page.getByTestId('tt-new-end').fill('11:50');
  await page.getByTestId('tt-new-save').click();
  await page.getByTestId('tt-new-cancel').click();
  await expect(page.getByTestId('tt-week-summary')).toHaveText('4 classes a week · 3 h 20 min · 2 days');
  await expect(page.getByTestId('tt-week-day')).toHaveText(['Monday', 'Wednesday']);

  // Today's classes, marked in one tap each; the attendance tracker follows.
  await expect(page.getByTestId('tt-day-label')).toHaveText('Today, Wednesday');
  await expect(page.getByTestId('tt-class-subject')).toHaveText(['Operating Systems', 'Computer Networks', 'DBMS']);
  await page.getByTestId('tt-mark-present').nth(0).click();
  await expect(page.getByTestId('tt-class-attendance').nth(0)).toHaveText('Attendance in Operating Systems: 100% (1 of 1, need 75%).');
  await page.getByTestId('tt-mark-present').nth(0).click(); // tapping the same mark again clears it
  await expect(page.getByTestId('tt-class-attendance').nth(0)).toHaveText(/^Not marked yet./);
  await page.getByTestId('tt-mark-present').nth(0).click();
  await page.getByTestId('tt-mark-cancelled').nth(1).click();
  await expect(page.getByTestId('tt-class-attendance').nth(1)).toHaveText('Cancelled: not counted as a class held.');
  await page.getByTestId('tt-mark-absent').nth(2).click();
  await expect(page.getByTestId('tt-class-attendance').nth(2)).toHaveText('Attendance in DBMS: 0% (0 of 1, need 75%).');
  await both(page, '/timetable (marked)', findings);

  // Earlier days: Tuesday has no classes; Monday's class can still be marked.
  await page.getByTestId('tt-day-back').click();
  await expect(page.getByTestId('tt-day-label')).toHaveText('Yesterday, Tuesday');
  await expect(page.getByTestId('tt-day-empty')).toHaveText('No classes on Tuesday.');
  await page.getByTestId('tt-day-back').click();
  await expect(page.getByTestId('tt-day-label')).toHaveText('Monday, 7 Dec');
  await page.getByTestId('tt-mark-absent').click();
  await expect(page.getByTestId('tt-class-attendance')).toHaveText('Attendance in Maths: 0% (0 of 1, need 75%).');

  await page.getByTestId('tt-open-attendance').click();
  await expect(page).toHaveURL(/\/attendance$/);
  await expect(page.getByTestId('att-name')).toHaveText(['DBMS', 'Maths', 'Operating Systems']);
  await expect(page.getByTestId('att-count')).toHaveText(['0 of 1 classes · need 75%', '0 of 1 classes · need 75%', '1 of 1 classes · need 75%']);

  // Home shows the class going on.
  await page.goto('/');
  await expect(page.getByTestId('home-next-class-subject')).toHaveText('Operating Systems');
  await expect(page.getByTestId('home-next-class-when')).toHaveText('now, until 9:50 am · B-204 · Lecture');
  await audit(page, '/ (next class)', 'light', findings);

  await page.goto('/timetable');
  await page.reload();
  await expect(page.getByTestId('tt-class-subject')).toHaveText(['Operating Systems', 'Computer Networks', 'DBMS']);
  await expect(page.getByTestId('tt-class-attendance').nth(0)).toHaveText('Attendance in Operating Systems: 100% (1 of 1, need 75%).');

  // Removing a class asks first and keeps the attendance already counted.
  await page.getByRole('button', { name: 'Remove Maths on Monday at 11:00 am' }).click();
  await expect(page.getByTestId('tt-week-day')).toHaveText(['Wednesday']);
  await page.goto('/attendance');
  await expect(page.getByTestId('att-card')).toHaveCount(3);
  expect(findings).toEqual([]);
});

test('before and after: retaking a quiz compares the first try with the latest', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await waitForSample(page);
  const { quizzes } = await sampleIds(page);
  await page.goto(`/quiz/${quizzes}`);

  const take = async (choices: number[]) => {
    await page.getByTestId('start-quiz').click();
    for (const choice of choices) {
      await page.getByTestId(`option-${choice}`).click();
      await page.getByTestId('check-answer').click();
      await page.getByTestId('next-question').click();
    }
  };
  await take([0, 0, 0, 0, 0]);
  await expect(page.getByText('0 of 5 correct')).toBeVisible();
  await expect(page.getByTestId('quiz-gain')).toHaveCount(0);

  // Every answer in the review can be reported; without an account the student is asked to sign in.
  await page.getByTestId('report-question').first().click();
  await expect(page).toHaveURL(/\/feedback\?.*kind=wrong_answer/);
  await expect(page.getByText('Sign in to send feedback')).toBeVisible();
  await page.goBack();

  await page.goto(`/quiz/${quizzes}`);
  await take([2, 1, 2, 1, 1]);
  await expect(page.getByText('5 of 5 correct')).toBeVisible();
  await expect(page.getByTestId('quiz-gain')).toHaveText('First try 0%, now 100% (+100 points). The questions were the same, so part of any rise is remembering them.');

  await page.goto('/progress');
  await expect(page.getByTestId('gain-summary')).toHaveText('1 quiz retaken: first try 0% on average, latest 100% (+100 points)');
  await expect(page.getByTestId('gain-counts')).toHaveText('1 higher · 0 the same · 0 lower');
  await expect(page.getByTestId('gain-row')).toContainText('0% → 100% · Much higher · 2 attempts');
  await both(page, '/progress (before and after)', findings);
  expect(findings).toEqual([]);
});

test('feedback and usage sharing ask for an account and are reachable from Profile, About and the tools', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/profile');
  await page.getByTestId('profile-feedback').click();
  await expect(page).toHaveURL(/\/feedback$/);
  await expect(page.getByText('Sign in to send feedback')).toBeVisible();
  await both(page, '/feedback (signed out)', findings);
  // No team inbox for students.
  await page.goto('/profile');
  await expect(page.getByTestId('profile-team')).toHaveCount(0);
  await page.goto('/team');
  await expect(page.getByText('Learnivo team only')).toBeVisible();

  await page.goto('/about');
  await page.getByTestId('about-feedback').click();
  await expect(page).toHaveURL(/\/feedback$/);

  await page.goto('/tools');
  await page.getByPlaceholder(/search/i).fill('report bug');
  await expect(page.getByText('Send feedback')).toBeVisible();

  // Usage numbers are off and cannot be switched on without an account.
  await page.goto('/privacy');
  await expect(page.getByTestId('measure-state')).toHaveText('Off. Sign in to choose this.');
  await expect(page.getByRole('switch', { name: 'Share basic usage numbers' })).toBeDisabled();
  await expect(page.getByTestId('measure-show')).toHaveCount(0);
  await audit(page, '/privacy (usage sharing)', 'light', findings);
  expect(findings).toEqual([]);
});
