import { expect, test, type Page } from '@playwright/test';
import { audit, onboard, waitForSample, type Finding } from './helpers';

/** Correct option for each sample-quiz question (the paper is shuffled, so match by prompt). */
const ANSWERS: [RegExp, string][] = [
  [/NOT one of the Coffman/, 'Preemption'],
  [/Banker/, 'Avoidance'],
  [/convoy effect/, 'First-Come First-Served'],
  [/minimises average waiting/, 'Shortest Job First'],
  [/Paging eliminates/, 'External'],
];

async function currentPrompt(page: Page) {
  const subtitle = await page.locator('main, body').innerText();
  return ANSWERS.find(([re]) => re.test(subtitle))!;
}

/** Number of answered questions in the saved mock exam, read from the app's local database. */
async function savedAnswers(page: Page) {
  return page.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const req = indexedDB.open('learnivo');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const all = req.result.transaction('records').objectStore('records').getAll();
          all.onsuccess = () => {
            const row = (all.result as { collection: string; data: string }[]).find((r) => r.collection === 'mocks');
            const answers: (number | null)[] = row ? (JSON.parse(row.data) as { answers: (number | null)[] }).answers : [];
            resolve(answers.filter((x) => x !== null).length);
          };
        };
      }),
  );
}

async function startSampleMock(page: Page) {
  await onboard(page);
  await waitForSample(page);
  await page.goto('/mock');
  await expect(page.getByRole('checkbox', { name: /Deadlocks & scheduling check/ })).toBeChecked();
  await page.getByTestId('start-mock').click();
  await expect(page.getByRole('timer')).toBeVisible();
}

test.beforeEach(({ page }) => {
  // The submit confirmation is a browser dialog: accept it.
  page.on('dialog', (d) => void d.accept());
});

test('mock exam: answer, flag, survive a reload, submit and see negative marking', async ({ page }) => {
  await onboard(page);
  await waitForSample(page);
  await page.goto('/mock');
  const findings: Finding[] = [];
  await audit(page, '/mock (setup)', 'light', findings);
  await page.getByRole('button', { name: '−¼ per wrong' }).click();
  await page.getByTestId('start-mock').click();
  await expect(page.getByRole('timer')).toHaveAccessibleName(/Time left 10:00|Time left 9:5\d/);

  // Question 1: right answer. Question 2: wrong answer, marked for review.
  const [, right] = await currentPrompt(page);
  await page.getByRole('radio', { name: new RegExp(`: ${right}$`) }).click();
  await expect(page.getByRole('radio', { name: new RegExp(`: ${right}$`) })).toBeChecked();
  await page.getByTestId('mock-next').click();
  const [, right2] = await currentPrompt(page);
  const wrong = page.getByRole('radio').filter({ hasNotText: right2 }).first();
  await wrong.click();
  await page.getByTestId('mock-flag').click();

  // Palette shows the state in words, not only colour.
  await page.getByTestId('mock-palette-toggle').click();
  await expect(page.getByRole('button', { name: 'Question 1, answered', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Question 2, answered, marked for review, current question', exact: true })).toBeVisible();
  await audit(page, '/mock/[id] (exam, palette open)', 'light', findings);

  // A reload (or crash) resumes the same exam with answers kept and the clock still running.
  await page.reload();
  await expect(page.getByRole('timer')).toBeVisible();
  await page.getByTestId('mock-palette-toggle').click();
  await expect(page.getByRole('button', { name: 'Question 2, answered, marked for review', exact: false })).toBeVisible();

  await page.getByTestId('mock-submit').click();
  await expect(page.getByRole('heading', { name: 'Mock exam results' })).toBeVisible();
  // 1 right, 1 wrong at −¼, 3 skipped → 0.75 of 5.
  await expect(page.getByText('0.75', { exact: true })).toBeVisible();
  await expect(page.getByText('1 correct', { exact: true })).toBeVisible();
  await expect(page.getByText('1 wrong', { exact: true })).toBeVisible();
  await expect(page.getByText('3 skipped', { exact: true })).toBeVisible();
  await expect(page.getByText(/XP needs at least 10 questions/)).toBeVisible();
  await page.getByRole('tab', { name: /Marked 1/ }).click();
  await expect(page.getByText(/Your answer:/)).toHaveCount(1);
  await audit(page, '/mock/[id] (results)', 'light', findings);

  // Past results are listed on the setup screen.
  await page.goto('/mock');
  await expect(page.getByText('Past mock exams')).toBeVisible();
  expect(findings).toEqual([]);
});

test('mock exam submits itself when time runs out, even if the app was closed', async ({ page }) => {
  await page.clock.install();
  await startSampleMock(page);
  const [, right] = await currentPrompt(page);
  await page.getByRole('radio', { name: new RegExp(`: ${right}$`) }).click();
  // The answer is written to the device within ~120 ms; wait for that, as a student would.
  await expect.poll(() => savedAnswers(page)).toBe(1);
  // Leave the exam, let the time run out, come back.
  await page.goto('/');
  await page.clock.fastForward('10:30');
  await page.goto('/mock');
  await page.getByTestId('resume-mock').click().catch(() => undefined);
  await expect(page.getByRole('heading', { name: 'Mock exam results' })).toBeVisible();
  await expect(page.getByText(/Time ran out/)).toBeVisible();
  await expect(page.getByText('1 correct', { exact: true })).toBeVisible();
});

test('mock exam works offline', async ({ page, context }) => {
  await onboard(page);
  await waitForSample(page);
  await page.waitForFunction(async () => (await navigator.serviceWorker.getRegistration())?.active?.state === 'activated');
  await page.reload();
  // The reloaded page must be under the service worker's control before going offline (as in pwa.spec).
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.goto('/mock');
  await page.getByTestId('start-mock').click();
  await expect(page.getByRole('timer')).toBeVisible();
  await page.getByTestId('mock-submit').click();
  await expect(page.getByText('5 skipped', { exact: true })).toBeVisible();
  await context.setOffline(false);
});
