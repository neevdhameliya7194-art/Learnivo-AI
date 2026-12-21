import { expect, test, type Page } from '@playwright/test';
import { auditBoth, onboard, onboardAs, type Finding } from './helpers';

/**
 * Calm first days (packages/shared/src/experience.ts): a brand-new student sees a short starting guide,
 * one shortcut row and no streak/level/mission clutter; "Show everything" opens it all, and All tools
 * starts with a short "Start here" list while search still finds every tool.
 */

test.beforeEach(async ({ page }) => {
  // Nothing here needs the network beyond the app itself.
  await page.route('**/api/ai/**', (r) => r.abort());
});

test('new school student: calm Home, the four-step starting guide, Try it opens board prep, skip sticks', async ({ page }) => {
  const findings: Finding[] = [];
  await onboardAs(page, 'school', '10');

  // Calm Home: the guide, shortcuts (Board prep first for school) and the gentle note; no level ring or mission.
  await expect(page.getByTestId('start-guide')).toBeVisible();
  await expect(page.getByTestId('guide-progress')).toHaveText('Starting guide · 1 of 4');
  await expect(page.getByTestId('guide-title')).toHaveText('Ask anything');
  await expect(page.getByTestId('guide-back')).toHaveCount(0);
  await expect(page.getByTestId('level-tile')).toHaveCount(0);
  await expect(page.getByTestId('home-mission')).toHaveCount(0);
  await expect(page.getByTestId('due-card')).toHaveCount(0);
  await expect(page.getByTestId('home-calm')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Board prep: CBSE chapter practice and papers' })).toBeVisible();
  await auditBoth(page, '/ (calm, guide step 1)', findings);

  // Next, Back, Next, Next: step 3 is the school student's key tool.
  await page.getByTestId('guide-next').click();
  await expect(page.getByTestId('guide-progress')).toHaveText('Starting guide · 2 of 4');
  await expect(page.getByTestId('guide-title')).toHaveText('Your study space');
  await page.getByTestId('guide-back').click();
  await expect(page.getByTestId('guide-title')).toHaveText('Ask anything');
  await page.getByTestId('guide-next').click();
  await page.getByTestId('guide-next').click();
  await expect(page.getByTestId('guide-progress')).toHaveText('Starting guide · 3 of 4');
  await expect(page.getByTestId('guide-title')).toHaveText('Prepare for your exams');
  await expect(page.getByTestId('guide-try')).toHaveText(/Open board prep/);

  // "Try it" opens the tool and leaves the guide on the next step for later.
  await page.getByTestId('guide-try').click();
  await expect(page).toHaveURL(/\/board$/);
  await expect(page.getByTestId('board-chapters')).toBeVisible();
  await page.goBack();
  await expect(page.getByTestId('guide-progress')).toHaveText('Starting guide · 4 of 4');
  await expect(page.getByTestId('guide-title')).toHaveText('Plan your days');
  await expect(page.getByTestId('guide-next')).toHaveText(/Done/);

  // Skip: the guide gives way to the single "Do this first" card, and stays gone after a reload.
  await page.getByTestId('guide-skip').click();
  await expect(page.getByTestId('start-guide')).toHaveCount(0);
  await expect(page.getByTestId('home-first-step')).toBeVisible();
  await expect(page.getByTestId('home-first-step')).toContainText('Do this first: see a topic explained');
  await auditBoth(page, '/ (calm, first step)', findings);
  await page.reload();
  await expect(page.getByTestId('home-first-step')).toBeVisible();
  await expect(page.getByTestId('start-guide')).toHaveCount(0);
  await page.getByTestId('home-first-step-go').click();
  await expect(page).toHaveURL(/\/visualize/);

  // Help & about → Replay brings the guide back at step 1.
  await page.goto('/about');
  await expect(page.getByTestId('about-guide')).toBeVisible();
  await expect(page.getByTestId('about-show-all')).toBeVisible();
  await auditBoth(page, '/about', findings);
  await page.getByTestId('replay-guide').click();
  await expect(page.getByTestId('start-guide')).toBeVisible();
  await expect(page.getByTestId('guide-progress')).toHaveText('Starting guide · 1 of 4');
  // Done on the last step finishes it for good.
  for (let i = 0; i < 3; i++) await page.getByTestId('guide-next').click();
  await page.getByTestId('guide-next').click();
  await expect(page.getByTestId('start-guide')).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('home-first-step')).toBeVisible();
  await expect(page.getByTestId('start-guide')).toHaveCount(0);

  // "Show everything": the level ring, due cards and daily mission appear; the calm note goes.
  await page.getByTestId('home-show-all').click();
  await expect(page.getByTestId('level-tile')).toBeVisible();
  await expect(page.getByTestId('due-card')).toBeVisible();
  await expect(page.getByTestId('home-mission')).toBeVisible();
  await expect(page.getByTestId('home-calm')).toHaveCount(0);
  await expect(page.getByTestId('home-first-step')).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('level-tile')).toBeVisible();
  await auditBoth(page, '/ (everything)', findings);
  await page.goto('/about');
  await expect(page.getByTestId('about-show-all')).toHaveCount(0);
  expect(findings).toEqual([]);
});

test('new school student: All tools starts with "Start here", folds the rest, and search finds every tool', async ({ page }) => {
  const findings: Finding[] = [];
  await onboardAs(page, 'school', '9');
  await page.goto('/tools');
  await expect(page.getByRole('heading', { name: 'Start here' })).toBeVisible();
  await expect(page.getByText('The tools school students usually begin with.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Board exam prep/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^AI Tutor/ })).toBeVisible();
  // Unit converter is not a "Start here" tool, so it is folded away.
  await expect(page.getByRole('button', { name: /^Unit converter/ })).toHaveCount(0);
  await expect(page.getByTestId('tools-show-all')).toBeVisible();
  await expect(page.getByTestId('tools-show-all')).toHaveText(/Show all tools \(\d+ more\)/);
  await auditBoth(page, '/tools (folded)', findings);

  // Search looks through every tool, folded or not.
  await page.getByLabel('Search tools').fill('unit');
  await expect(page.getByRole('button', { name: /^Unit converter/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Start here' })).toHaveCount(0);
  await page.getByLabel('Search tools').fill('');
  await expect(page.getByRole('heading', { name: 'Start here' })).toBeVisible();

  // Show all tools: the rest appear and the choice is remembered.
  await page.getByTestId('tools-show-all').click();
  await expect(page.getByRole('heading', { name: 'All tools by group' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Unit converter/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: /^Unit converter/ })).toBeVisible();
  await page.getByRole('button', { name: 'Show fewer' }).click();
  await expect(page.getByTestId('tools-show-all')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Unit converter/ })).toHaveCount(0);
  expect(findings).toEqual([]);
});

test('JEE student: the guide\'s third step is PYQ practice, and the first-step card points there after skipping', async ({ page }) => {
  await onboardAs(page, 'jee', '12');
  await page.getByTestId('guide-next').click();
  await page.getByTestId('guide-next').click();
  await expect(page.getByTestId('guide-title')).toHaveText('Practise past-paper questions');
  await page.getByTestId('guide-skip').click();
  await expect(page.getByTestId('home-first-step')).toContainText('Do this first: 10 PYQ questions');
  await page.getByTestId('home-first-step-go').click();
  await expect(page).toHaveURL(/\/practice/);
});

/**
 * Makes the signed-in student look like one who studied here before student types existed: no stage
 * or class in the profile, one finished study session, and the first-days choices never made. Written
 * straight into the app's local database while the app is not running (on a plain file of the same site).
 */
async function makePreStagesStudent(page: Page) {
  await page.waitForTimeout(800); // let the app finish saving
  // A plain file on the same origin, so the app isn't running while its database is changed.
  await page.goto('/manifest.webmanifest');
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('learnivo');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction(['meta', 'records'], 'readwrite');
          const meta = tx.objectStore('meta');
          const get = meta.get('profile');
          get.onsuccess = () => {
            const profile = JSON.parse(get.result as string) as Record<string, unknown>;
            delete profile.stage;
            delete profile.grade;
            meta.put(JSON.stringify(profile), 'profile');
          };
          meta.delete('first-days');
          const now = new Date();
          const id = crypto.randomUUID();
          const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
          tx.objectStore('records').put({ collection: 'sessions', id, data: JSON.stringify({ id, createdAt: now.toISOString(), updatedAt: now.toISOString(), version: 1, kind: 'quiz', minutes: 10, at: now.toISOString(), day }) });
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        };
      }),
  );
  await page.goto('/');
}

test('student from before student types: "Which describes you?" once, saving JEE reshapes Home', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await makePreStagesStudent(page);

  await expect(page.getByTestId('stage-prompt')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Which describes you?' })).toBeVisible();
  // One card at a time: the starting guide waits.
  await expect(page.getByTestId('start-guide')).toHaveCount(0);
  await expect(page.getByTestId('stage-prompt-save')).toBeDisabled();
  await auditBoth(page, '/ (stage prompt)', findings);

  await page.getByTestId('stage-prompt-jee').click();
  await expect(page.getByTestId('stage-prompt-jee')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('stage-prompt-grade-12').click();
  await page.getByTestId('stage-prompt-save').click();
  await expect(page.getByText('Saved. Home now fits JEE prep. Change it anytime in Profile.')).toBeVisible();
  await expect(page.getByTestId('stage-prompt')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'PYQ practice: JEE and NEET questions by chapter' })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('tab', { name: 'Home' })).toBeVisible();
  await expect(page.getByTestId('stage-prompt')).toHaveCount(0);
  await page.getByRole('tab', { name: 'Profile' }).click();
  await expect(page.getByText('JEE prep · Class 12')).toBeVisible();
  expect(findings).toEqual([]);
});

test('student from before student types: "Not now" hides the question for good and keeps college Home', async ({ page }) => {
  await onboard(page);
  await makePreStagesStudent(page);
  await expect(page.getByTestId('stage-prompt')).toBeVisible();
  await page.getByTestId('stage-prompt-later').click();
  await expect(page.getByTestId('stage-prompt')).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('tab', { name: 'Home' })).toBeVisible();
  await expect(page.getByTestId('stage-prompt')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'PYQ practice: JEE and NEET questions by chapter' })).toHaveCount(0);
});

test('a brand-new student is never asked "Which describes you?" (they just chose in sign-up)', async ({ page }) => {
  await onboardAs(page, 'neet', '11');
  await expect(page.getByTestId('start-guide')).toBeVisible();
  await expect(page.getByTestId('stage-prompt')).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('start-guide')).toBeVisible();
  await expect(page.getByTestId('stage-prompt')).toHaveCount(0);
});

test('note: Listen reads it aloud with the device voice, Stop and leaving stop it; Try next appears after saving', async ({ page }) => {
  const findings: Finding[] = [];
  // Record what would be spoken instead of making sound; no end event comes, so it "keeps speaking" until stopped.
  await page.addInitScript(() => {
    const w = window as unknown as { spoken: string[]; cancels: number };
    w.spoken = [];
    w.cancels = 0;
    window.speechSynthesis.speak = (u: SpeechSynthesisUtterance) => void w.spoken.push(u.text);
    window.speechSynthesis.cancel = () => void w.cancels++;
  });
  const spoken = () => page.evaluate(() => (window as unknown as { spoken: string[] }).spoken.join(' '));
  const cancels = () => page.evaluate(() => (window as unknown as { cancels: number }).cancels);
  await onboard(page);

  await page.goto('/note/new');
  await page.getByTestId('note-title').fill('Deadlock conditions');
  await page.getByTestId('note-body').fill('Four conditions: mutual exclusion, hold and wait, no preemption and circular wait.');
  await page.getByTestId('save-note').click();
  await expect(page).toHaveURL(/\/note\/[^/?]+\?saved=1$/);
  const noteId = page.url().match(/\/note\/([^/?]+)/)![1]!;

  // Try next: a quiz and flashcards made from this note.
  await expect(page.getByTestId('try-next')).toBeVisible();
  await expect(page.getByTestId('try-next-quiz')).toContainText('Make a quiz from this note');
  await expect(page.getByTestId('try-next-flashcards')).toContainText('Turn it into flashcards');
  await auditBoth(page, '/note/[id] (saved, Try next)', findings);

  // Listen → Stop.
  await page.getByTestId('note-listen').click();
  await expect(page.getByTestId('note-listen-stop')).toBeVisible();
  await expect.poll(spoken).toContain('Deadlock conditions. Four conditions: mutual exclusion');
  const before = await cancels();
  await page.getByTestId('note-listen-stop').click();
  await expect(page.getByTestId('note-listen')).toBeVisible();
  expect(await cancels()).toBeGreaterThan(before);

  // Leaving the note while it is being read stops the voice.
  await page.getByTestId('note-listen').click();
  await expect(page.getByTestId('note-listen-stop')).toBeVisible();
  const whileReading = await cancels();
  await page.getByTestId('try-next-quiz').click();
  await expect(page).toHaveURL(new RegExp(`/create\\?fromNote=${noteId}&kinds=quiz`));
  await expect.poll(cancels).toBeGreaterThan(whileReading);

  // Opening the note again later (not just saved): no suggestions.
  await page.goto(`/note/${noteId}`);
  await expect(page.getByTestId('note-listen')).toBeVisible();
  await expect(page.getByTestId('try-next')).toHaveCount(0);
  expect(findings).toEqual([]);
});
