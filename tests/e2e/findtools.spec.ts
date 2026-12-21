import { expect, test, type Page } from '@playwright/test';
import { audit, onboard, sampleIds, waitForSample, type Finding } from './helpers';

// Search everything, fill-in-the-blank cards and the formula sheet need no AI and no internet (ADR-148, ADR-149).
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('search everything: Ctrl+K and "/" open it, every word must match, filters by kind, a result opens', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await waitForSample(page);

  await page.keyboard.press('Control+k');
  await expect(page).toHaveURL(/\/search$/);
  await expect(page.getByText('Find anything you’ve saved')).toBeVisible();

  const input = page.getByTestId('search-input');
  await input.fill('deadlock');
  await expect(page.getByTestId('search-hit').first()).toBeVisible();
  // Notes, cards, the sample document's pages and the quiz all mention deadlock.
  await expect(page.getByTestId('search-filter-note')).toBeVisible();
  await expect(page.getByTestId('search-filter-document')).toBeVisible();
  await both(page, '/search (results)', findings);

  await page.getByTestId('search-filter-document').click();
  const docHits = page.getByTestId('search-hit');
  await expect(docHits.first()).toContainText('Page');
  for (const t of await docHits.allTextContents()) expect(t).toContain('Document');

  await input.fill('deadlock unicornword');
  await expect(page.getByText('Nothing found')).toBeVisible();

  await input.fill('binary search');
  await page.getByTestId('search-hit').filter({ hasText: 'Binary search in one page' }).first().click();
  await expect(page).toHaveURL(/\/note\//);

  // "/" outside a text field also opens search; inside a field it types normally.
  await page.goto('/');
  await expect(page.getByRole('tab', { name: 'Home' })).toBeVisible();
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press('/');
  await expect(page).toHaveURL(/\/search$/);
  await page.getByTestId('search-input').pressSequentially('a/b');
  await expect(page.getByTestId('search-input')).toHaveValue('a/b');

  // From the Study tab's search box.
  await page.goto('/study?tab=subjects');
  await page.getByLabel('Search your library').fill('coffman');
  await page.getByTestId('study-search-all').click();
  await expect(page).toHaveURL(/\/search\?q=coffman/);
  await expect(page.getByTestId('search-hit').first()).toBeVisible();
  expect(findings).toEqual([]);
});

test('fill-in-the-blank cards from a note, then the formula sheet saved as a note', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await waitForSample(page);

  await page.goto('/study?tab=notes');
  await page.getByText('Deadlocks — quick notes').first().click();
  await page.getByTestId('note-cloze').click();
  await expect(page).toHaveURL(/\/deck\//);
  await expect(page.getByText('Deadlocks — quick notes — fill in the blanks').first()).toBeVisible();
  await expect(page.getByText(/_____ happens when each process/).first()).toBeVisible();

  // Making them again does not duplicate the deck or the cards.
  await page.goBack();
  await page.getByTestId('note-cloze').click();
  await expect(page.getByText('These cards are already in the deck.')).toBeVisible();

  await page.goto('/tools');
  await page.getByText('Formula sheet').first().click();
  await expect(page).toHaveURL(/\/formulas$/);
  const sheet = page.getByTestId('formula-sheet');
  await expect(sheet).toContainText('Binary search in one page');
  await expect(sheet).toContainText('Offline extract (not AI)');
  await both(page, '/formulas', findings);

  await page.getByTestId('formula-save').click();
  await expect(page).toHaveURL(/\/note\//);
  await expect(page.getByText('All subjects — formula sheet').first()).toBeVisible();
  expect(findings).toEqual([]);
});

test('note templates: a lab record starts with the usual sections and saves', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/note/new');
  await expect(page.getByTestId('note-template-lab')).toBeVisible();
  await both(page, '/note/new (templates)', findings);
  await page.getByTestId('note-template-lab').click();
  await expect(page.getByTestId('note-body')).toHaveValue(/## Aim[\s\S]*## Procedure[\s\S]*## Result/);
  // Once the note has text, the template choice gets out of the way.
  await expect(page.getByTestId('note-template-lab')).toHaveCount(0);
  await page.getByTestId('note-title').fill('Ohm’s law experiment');
  await page.getByTestId('save-note').click();
  await expect(page.getByRole('heading', { name: 'Aim' })).toBeVisible();
  expect(findings).toEqual([]);
});

test('mistake book: wrong answers appear with the right one; practising a question right removes it', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await waitForSample(page);
  await page.goto('/mistakes');
  await expect(page.getByText('No quiz answers yet')).toBeVisible();

  const { quizzes } = await sampleIds(page);
  await page.goto(`/quiz/${quizzes}`);
  await page.getByTestId('start-quiz').click();
  for (let i = 0; i < 5; i++) {
    await page.getByTestId('option-0').click();
    await page.getByTestId('check-answer').click();
    await page.getByTestId('next-question').click();
  }
  await expect(page.getByText(/of 5 correct/)).toBeVisible();
  const wrong = 5 - Number((await page.getByText(/of 5 correct/).first().textContent())!.match(/(\d) of 5/)![1]);

  await page.goto('/tools');
  await page.getByText('Mistake book').first().click();
  await expect(page).toHaveURL(/\/mistakes$/);
  await expect(page.getByTestId('mistake')).toHaveCount(wrong);
  await both(page, '/mistakes', findings);

  // The first mistake's right answer, answered right in the practice quiz, leaves the book.
  const right = (await page.getByText(/^Right answer: /).first().textContent())!.replace('Right answer: ', '');
  await page.getByTestId('practise-mistakes').click();
  await expect(page).toHaveURL(/\/quiz\//);
  await page.getByTestId('start-quiz').click();
  const esc = right.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  await page.getByLabel(new RegExp(`^Option [A-D]: ${esc}`)).first().click();
  await page.getByTestId('check-answer').click();
  for (let i = 1; i < wrong; i++) {
    await page.getByTestId('next-question').click();
    await page.getByTestId('option-0').click();
    await page.getByTestId('check-answer').click();
  }
  await page.getByTestId('next-question').click();
  await page.goto('/mistakes');
  await expect(page.getByTestId('mistake')).toHaveCount(wrong - 1);
  expect(findings).toEqual([]);
});

test('website about: offers the Android app only when one is published', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.route('**/app-version.json', (r) => r.fulfill({ status: 404, body: 'none' }));
  await page.goto('/about');
  await expect(page.getByTestId('app-version')).toBeVisible();
  await expect(page.getByTestId('get-android')).toHaveCount(0);

  await page.unroute('**/app-version.json');
  await page.route('**/app-version.json', (r) =>
    r.fulfill({ json: { android: { version: '0.2.1', versionCode: 3, url: '/download/learnivo-ai-0.2.1.apk', sizeBytes: 25_000_000, notes: [] } } }),
  );
  await page.reload();
  await expect(page.getByTestId('get-android')).toHaveText(/Get the Android app 0\.2\.1 \(24 MB\)/);
  await both(page, '/about (Android download)', findings);

  // A file pointing anywhere but this website is ignored.
  await page.unroute('**/app-version.json');
  await page.route('**/app-version.json', (r) => r.fulfill({ json: { android: { version: '9.9.9', versionCode: 99, url: 'https://example.com/x.apk' } } }));
  await page.reload();
  await expect(page.getByTestId('app-version')).toBeVisible();
  await expect(page.getByTestId('get-android')).toHaveCount(0);
  expect(findings).toEqual([]);
});

test('calculator: live preview, degrees and radians, history with ans, plain-language errors', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/tools');
  await page.getByText('Calculator', { exact: true }).first().click();
  await expect(page).toHaveURL(/\/calculator$/);

  const input = page.getByTestId('calc-input');
  await input.fill('2 sin(30) + sqrt(16)');
  await expect(page.getByTestId('calc-preview')).toHaveText('= 5');
  await page.getByTestId('calc-equals').click();
  await expect(page.getByTestId('calc-entry')).toHaveCount(1);
  await expect(input).toHaveValue('');

  // The keypad builds on the previous answer.
  await page.getByRole('button', { name: 'Insert ans' }).click();
  await page.getByRole('button', { name: 'Insert ×' }).click();
  await page.getByRole('button', { name: 'Insert 2', exact: true }).click();
  await expect(page.getByTestId('calc-preview')).toHaveText('= 10');
  await input.press('Enter');
  await expect(page.getByTestId('calc-entry')).toHaveCount(2);

  await page.getByTestId('calc-rad').click();
  await input.fill('cos(pi)');
  await expect(page.getByTestId('calc-preview')).toHaveText('= -1');

  await input.fill('4.7e-3');
  await expect(page.getByText('4.7 × 10^-3 (4.7 m)')).toBeVisible();

  await input.fill('1/0');
  await page.getByTestId('calc-equals').click();
  await expect(page.getByText('Division by zero.')).toBeVisible();
  await expect(page.getByTestId('calc-entry')).toHaveCount(2);
  await both(page, '/calculator', findings);
  expect(findings).toEqual([]);
});

test('unit converter: every unit at once, temperature offsets, KB vs KiB, absolute zero', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/calculator');
  await page.getByTestId('open-units').click();
  await expect(page).toHaveURL(/\/units$/);

  const value = page.getByTestId('units-value');
  await value.fill('1');
  await page.getByTestId('units-from-in').click();
  await expect(page.getByTestId('units-row-cm')).toContainText('2.54 cm');

  await page.getByTestId('units-cat-temperature').click();
  await page.getByTestId('units-from-C').click();
  await value.fill('100');
  await expect(page.getByTestId('units-row-F')).toContainText('212 °F');
  await expect(page.getByTestId('units-row-K')).toContainText('373.15 K');
  await value.fill('-300');
  await expect(page.getByText(/below absolute zero/).first()).toBeVisible();
  await expect(page.getByTestId('units-row-F')).toHaveCount(0);

  await page.getByTestId('units-cat-data').click();
  await page.getByTestId('units-from-KiB').click();
  await value.fill('1');
  await expect(page.getByTestId('units-row-B')).toContainText('1024 B');
  await expect(page.getByTestId('units-row-KB')).toContainText('1.024 KB');

  await value.fill('abc');
  await expect(page.getByText('Type a number, such as 2.5 or 1e-3.')).toBeVisible();
  await value.fill('5');
  await both(page, '/units', findings);
  expect(findings).toEqual([]);
});

test('repeating task: ticking it off adds next week’s copy once', async ({ page }) => {
  const findings: Finding[] = [];
  await page.clock.install({ time: new Date('2026-12-08T10:00:00') });
  await onboard(page);
  await page.goto('/task');
  await page.getByTestId('task-title').fill('Weekly lab record');
  await page.getByTestId('repeat-weekly').click();
  await expect(page.getByText('When you tick it off, the next one is added to your planner.')).toBeVisible();
  await audit(page, '/task (repeat)', 'light', findings);
  await page.getByTestId('save-task').click();
  await expect.poll(async () => (await sampleIds(page)).tasks ?? null, { timeout: 15_000 }).not.toBeNull();

  await page.goto('/planner');
  const open = page.getByRole('checkbox', { name: 'Mark Weekly lab record done' });
  await expect(open).toHaveCount(1);
  await expect(page.getByText(/Every week/).first()).toBeVisible();
  await open.click();
  // The copy for next Tuesday appears under Upcoming, still open; the original is done.
  await expect(page.getByRole('checkbox', { name: 'Mark Weekly lab record done' })).toHaveCount(1);
  await expect(page.getByRole('checkbox', { name: 'Mark Weekly lab record not done' })).toHaveCount(1);
  // Un-ticking and ticking again adds nothing more.
  await page.getByRole('checkbox', { name: 'Mark Weekly lab record not done' }).click();
  await expect(page.getByRole('checkbox', { name: 'Mark Weekly lab record done' })).toHaveCount(2);
  await page.getByRole('checkbox', { name: 'Mark Weekly lab record done' }).first().click();
  await expect(page.getByRole('checkbox', { name: /^Mark Weekly lab record/ })).toHaveCount(2);
  expect(findings).toEqual([]);
});

test('study calendar: empty at first, a finished task counts for today', async ({ page }) => {
  const findings: Finding[] = [];
  await page.clock.install({ time: new Date('2026-12-10T10:00:00') });
  await onboard(page);
  await page.goto('/progress');
  await expect(page.getByTestId('study-calendar-summary')).toHaveText(/No study time logged/);
  await expect(page.getByTestId('study-calendar-today')).toHaveCount(1);

  await page.goto('/task');
  await page.getByTestId('task-title').fill('Revise normal forms');
  await page.getByTestId('save-task').click();
  await expect.poll(async () => (await sampleIds(page)).tasks ?? null, { timeout: 15_000 }).not.toBeNull();
  await page.goto('/planner');
  await page.getByRole('checkbox', { name: 'Mark Revise normal forms done' }).click();
  await expect(page.getByRole('checkbox', { name: 'Mark Revise normal forms not done' })).toBeVisible();

  await page.goto('/progress');
  await expect(page.getByTestId('study-calendar-summary')).toHaveText(/^Studied on 1 of the last 81 days · 30 min · longest run 1 day$/);
  await page.getByTestId('study-calendar').screenshot({ path: 'C:/Users/Neev/AppData/Local/Temp/claude/s/862255127774/scratchpad/calendar.png' });
  await both(page, '/progress (calendar)', findings);
  expect(findings).toEqual([]);
});

test('reversed cards: short answers get a back-to-front copy once; long answers are left alone', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/deck/new');
  await page.getByTestId('deck-title').fill('Networks — ports');
  await page.getByTestId('create-deck').click();
  await expect(page).toHaveURL(/\/deck\/(?!new)/);

  const addCard = async (front: string, back: string) => {
    await page.getByTestId('add-card').click();
    await page.getByTestId('card-front').fill(front);
    await page.getByTestId('card-back').fill(back);
    await page.getByTestId('save-card').click();
  };
  await addCard('Port of HTTPS', '443');
  await addCard('Explain paging', 'Paging splits a process into fixed-size pages and memory into frames of the same size, so a process need not be contiguous in memory.');
  await expect(page.getByText('2 cards ·')).toBeVisible();

  await page.getByTestId('add-reversed').click();
  await expect(page.getByText('Added 1 reversed card')).toBeVisible();
  await expect(page.getByText('3 cards ·')).toBeVisible();
  await expect(page.getByText('Port of HTTPS').first()).toBeVisible();

  await page.getByTestId('add-reversed').click();
  await expect(page.getByText('Every short-answer card already has its reverse')).toBeVisible();
  await expect(page.getByText('3 cards ·')).toBeVisible();
  await audit(page, '/deck (reversed)', 'light', findings);
  expect(findings).toEqual([]);
});

test('quiz retake: options come in a new order, and scoring still follows the answer, not the position', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-10T10:00:00') });
  await onboard(page);
  await waitForSample(page);
  const { quizzes } = await sampleIds(page);
  await page.goto(`/quiz/${quizzes}`);

  // First try: written order (option-0 is shown as A).
  await page.getByTestId('start-quiz').click();
  const firstLabels: string[] = [];
  for (let i = 0; i < 5; i++) {
    firstLabels.push((await page.getByTestId('option-0').getAttribute('aria-label'))!);
    await page.getByTestId('option-0').click();
    await page.getByTestId('check-answer').click();
    await page.getByTestId('next-question').click();
  }
  expect(firstLabels.every((l) => l.startsWith('Option A:'))).toBe(true);
  const rights = (await page.getByText(/^Correct: /).allTextContents()).map((t) => t.replace('Correct: ', ''));
  expect(rights).toHaveLength(5);

  // Retake: shuffled, and picking each right answer by its text scores 5 of 5.
  await page.getByText('Retake', { exact: true }).click();
  let moved = 0;
  for (let i = 0; i < 5; i++) {
    if (!(await page.getByTestId('option-0').getAttribute('aria-label'))!.startsWith('Option A:')) moved++;
    const esc = rights[i]!.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    await page.getByLabel(new RegExp(`^Option [A-D]: ${esc}$`)).click();
    await page.getByTestId('check-answer').click();
    await expect(page.getByText('Correct', { exact: true })).toBeVisible();
    await page.getByTestId('next-question').click();
  }
  expect(moved).toBeGreaterThan(0);
  await expect(page.getByText('5 of 5 correct')).toBeVisible();
});

test('planner quick add: one line becomes a dated, timed, repeating task', async ({ page }) => {
  const findings: Finding[] = [];
  await page.clock.install({ time: new Date('2026-12-10T10:00:00') }); // Thursday
  await onboard(page);
  await page.goto('/planner');
  const box = page.getByTestId('quick-add');
  await box.fill('DBMS assignment fri 5pm weekly !high');
  const preview = page.getByTestId('quick-add-preview');
  await expect(preview).toContainText('“DBMS assignment”');
  for (const label of ['Tomorrow', '17:00', 'Every week', 'High priority']) await expect(preview.getByText(label, { exact: true })).toBeVisible();
  await audit(page, '/planner (quick add)', 'light', findings);
  await box.press('Enter');
  await expect(box).toHaveValue('');
  const row = page.getByRole('checkbox', { name: 'Mark DBMS assignment done' });
  await expect(row).toHaveCount(1);
  await expect(page.getByText(/Every week/).first()).toBeVisible();

  // Nothing but a date is not a task.
  await box.fill('tomorrow');
  await page.getByTestId('quick-add-go').click();
  await expect(page.getByText('Add a few words for the task itself')).toBeVisible();
  expect(findings).toEqual([]);
});

test('quiz by keyboard: number keys choose, Enter checks and moves on', async ({ page }) => {
  await onboard(page);
  await waitForSample(page);
  const { quizzes } = await sampleIds(page);
  await page.goto(`/quiz/${quizzes}`);
  await page.getByTestId('start-quiz').click();
  await expect(page.getByText('Keys: 1–4 or A–D to choose, Enter to check and continue.')).toBeVisible();
  // Focus on the page body, not a button.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());

  await page.keyboard.press('2');
  await expect(page.getByTestId('option-1')).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('c');
  await expect(page.getByTestId('option-2')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('option-1')).toHaveAttribute('aria-checked', 'false');
  await page.keyboard.press('Enter');
  await expect(page.getByText(/^(Correct|Not quite)$/)).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Question 2 of 5')).toBeVisible();

  // Enter without a choice does nothing.
  await page.keyboard.press('Enter');
  await expect(page.getByText(/^(Correct|Not quite)$/)).toHaveCount(0);
  for (let i = 2; i <= 5; i++) {
    await page.keyboard.press('1');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
  }
  await expect(page.getByText(/of 5 correct/)).toBeVisible();
});

test('exam countdown on Home: hidden with no exams, then counts down to one added by quick add', async ({ page }) => {
  const findings: Finding[] = [];
  await page.clock.install({ time: new Date('2026-12-10T10:00:00') });
  await onboard(page);
  await expect(page.getByTestId('exam-countdown')).toHaveCount(0);

  await page.goto('/planner');
  await page.getByTestId('quick-add').fill('OS midsem in 5 days');
  await expect(page.getByTestId('quick-add-preview').getByText('Exam', { exact: true })).toBeVisible();
  await page.getByTestId('quick-add').press('Enter');
  await expect(page.getByRole('checkbox', { name: 'Mark OS midsem done' })).toHaveCount(1);

  await page.getByRole('tab', { name: /Home/ }).click();
  const card = page.getByTestId('exam-countdown');
  await expect(card).toContainText('OS midsem');
  await expect(card).toContainText('In 5 days');
  await audit(page, '/ (exam countdown)', 'light', findings);
  await card.getByTestId('exam-countdown-item').click();
  await expect(page).toHaveURL(/\/task\?id=/);
  expect(findings).toEqual([]);
});

test('cards that keep slipping: forgotten five times, flagged with a suggestion and a filter', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/deck/new');
  await page.getByTestId('deck-title').fill('DBMS — keys');
  await page.getByTestId('create-deck').click();
  await expect(page).toHaveURL(/\/deck\/(?!new)/);
  const deckUrl = page.url();
  const deckId = deckUrl.split('/deck/')[1]!;
  for (const [front, back] of [['List the ACID properties', 'Atomicity, Consistency, Isolation, Durability'], ['Primary key', 'A minimal set of attributes that identifies each row']]) {
    await page.getByTestId('add-card').click();
    await page.getByTestId('card-front').fill(front!);
    await page.getByTestId('card-back').fill(back!);
    await page.getByTestId('save-card').click();
  }
  await expect(page.getByTestId('leech-summary')).toHaveCount(0);

  // Forget the ACID card five times (Space flips, 1 = Again), remembering the other.
  for (let i = 0; i < 5; i++) {
    await page.goto(`/review?deck=${deckId}&all=1`);
    for (let c = 0; c < 2; c++) {
      const front = await page.getByText(/List the ACID properties|Primary key/).first().textContent();
      await page.keyboard.press('Space');
      await page.keyboard.press(front?.includes('ACID') ? '1' : '3');
    }
  }
  await page.goto(deckUrl);
  await expect(page.getByTestId('leech-summary')).toContainText('1 card keeps slipping');
  // Ten reviews, five of them Again.
  await expect(page.getByText('Recall 50% · last 30 days')).toBeVisible();
  await expect(page.getByText('Forgotten 5 times')).toBeVisible();
  await expect(page.getByTestId('leech-advice')).toHaveText(/one card per item/);
  await page.getByTestId('leech-filter').click();
  await expect(page.getByText('Primary key')).toHaveCount(0);
  await both(page, '/deck (slipping)', findings);
  expect(findings).toEqual([]);
});

test('review forecast on Progress: counts the sample deck', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/progress');
  await waitForSample(page);
  await expect(page.getByTestId('review-forecast-summary')).toHaveText(/\d+ reviews? in the next 7 days/);
  await audit(page, '/progress (forecast)', 'dark', findings);
  expect(findings).toEqual([]);
});

test('note stats: word count and reading time', async ({ page }) => {
  await onboard(page);
  await waitForSample(page);
  const { notes } = await sampleIds(page);
  await page.goto(`/note/${notes}`);
  await expect(page.getByTestId('note-stats')).toHaveText(/^\d+ words? · \d+ min read$/);
});

test('undo the last review: the card comes back with its answer showing, and the count goes back', async ({ page }) => {
  await onboard(page);
  await waitForSample(page);
  const { decks } = await sampleIds(page);
  await page.goto(`/review?deck=${decks}&all=1`);
  await expect(page.getByText(/^Card 1 of \d+$/)).toBeVisible();
  const first = await page.getByTestId('flashcard').innerText();
  await page.getByTestId('show-answer').click();
  await page.getByTestId('rate-again').click();
  await expect(page.getByText(/^Card 2 of \d+$/)).toBeVisible();
  await page.getByTestId('undo-review').click();
  await expect(page.getByText(/^Card 1 of \d+$/)).toBeVisible();
  await expect(page.getByTestId('rate-good')).toBeVisible();
  expect((await page.getByTestId('flashcard').innerText()).length).toBeGreaterThan(0);
  expect(first.length).toBeGreaterThan(0);
  await expect(page.getByTestId('undo-review')).toHaveCount(0);
  // The undone review left no record.
  await expect
    .poll(() =>
      page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const req = indexedDB.open('learnivo');
        req.onsuccess = () => {
          const all = req.result.transaction('records').objectStore('records').getAll();
          all.onsuccess = () => resolve((all.result as { collection: string; data: string }[]).filter((r) => r.collection === 'reviews' && !(JSON.parse(r.data) as { deletedAt?: string | null }).deletedAt).length);
        };
      }),
    ))
    .toBe(0);
});

test('pause a card: left out of practice and due counts, and back after resuming', async ({ page }) => {
  await onboard(page);
  await page.goto('/deck/new');
  await page.getByTestId('deck-title').fill('OS — memory');
  await page.getByTestId('create-deck').click();
  await expect(page).toHaveURL(/\/deck\/(?!new)/);
  const deckUrl = page.url();
  for (const [front, back] of [['TLB', 'Caches recent page-table entries'], ['Thrashing', 'Too much paging, too little work']]) {
    await page.getByTestId('add-card').click();
    await page.getByTestId('card-front').fill(front!);
    await page.getByTestId('card-back').fill(back!);
    await page.getByTestId('save-card').click();
  }
  await expect(page.getByTestId('review-deck')).toHaveText(/Review 2 due/);
  await page.getByRole('button', { name: /^Thrashing Too much paging/ }).click();
  await page.getByTestId('pause-card').click();
  await expect(page.getByText('Paused', { exact: true })).toBeVisible();
  await expect(page.getByTestId('review-deck')).toHaveText(/Review 1 due/);
  await page.getByTestId('review-deck').click();
  await expect(page.getByText(/^Card 1 of 1$/)).toBeVisible();
  await page.goto(deckUrl);
  await page.getByRole('button', { name: /^Thrashing Too much paging/ }).click();
  await expect(page.getByTestId('pause-card')).toHaveText(/Resume card/);
  await page.getByTestId('pause-card').click();
  await expect(page.getByTestId('review-deck')).toHaveText(/Review 2 due/);
});

test('type answers in review: checked against the card, with a suggested rating', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/deck/new');
  await page.getByTestId('deck-title').fill('Networks — layers');
  await page.getByTestId('create-deck').click();
  await expect(page).toHaveURL(/\/deck\/(?!new)/);
  for (const [front, back] of [['Layer that routes packets', 'Network layer'], ['Layer that frames bits', 'Data link layer']]) {
    await page.getByTestId('add-card').click();
    await page.getByTestId('card-front').fill(front!);
    await page.getByTestId('card-back').fill(back!);
    await page.getByTestId('save-card').click();
  }
  await page.getByTestId('review-deck').click();
  await page.getByTestId('type-answers').click();
  const q = await page.getByTestId('flashcard').getByText(/^Layer that (routes packets|frames bits)$/).textContent();
  // Right answer with a typo, then a wrong one.
  await page.getByTestId('typed-answer').fill(q!.includes('routes') ? 'netwrok layer' : 'data link layr');
  await page.getByTestId('typed-answer').press('Enter');
  await expect(page.getByTestId('typed-result')).toContainText('Right, with small differences');
  await expect(page.getByTestId('rate-good')).toContainText('Suggested');
  await both(page, '/review (typed)', findings);
  await page.getByTestId('rate-good').click();
  await page.getByTestId('typed-answer').fill('physical layer');
  await page.getByTestId('show-answer').click();
  await expect(page.getByTestId('typed-result')).toContainText(/Not quite|Partly right/);
  // The choice is remembered.
  await page.reload();
  await expect(page.getByTestId('typed-answer')).toBeVisible();
  expect(findings).toEqual([]);
});

test('checklists in notes: tick an item from the note view, saved in the note', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/note/new');
  await page.getByTestId('note-title').fill('Lab prep');
  await page.getByTestId('note-body').fill('- [ ] Read the manual\n- [x] Charge the laptop\n- Bring the record');
  await page.getByTestId('save-note').click();
  await expect(page.getByTestId('note-check')).toHaveCount(2);
  const manual = page.getByRole('checkbox', { name: 'Read the manual' });
  await expect(manual).not.toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Charge the laptop' })).toBeChecked();
  await manual.click();
  await expect(manual).toBeChecked();
  await page.reload();
  await expect(page.getByRole('checkbox', { name: 'Read the manual' })).toBeChecked();
  await both(page, '/note (checklist)', findings);
  expect(findings).toEqual([]);
});

test('planner: move all overdue tasks to today in one tap', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-08T10:00:00') });
  await onboard(page);
  await page.goto('/planner');
  for (const line of ['DBMS assignment today', 'CN lab record today 5pm']) {
    await page.getByTestId('quick-add').fill(line);
    await page.getByTestId('quick-add-go').click();
  }
  await expect.poll(async () => (await sampleIds(page)).tasks ?? null).not.toBeNull();
  // Two days later both are overdue.
  await page.clock.setFixedTime(new Date('2026-12-10T10:00:00'));
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Overdue' })).toBeVisible();
  await page.getByRole('button', { name: 'Move all to today' }).click();
  await expect(page.getByRole('heading', { name: 'Overdue' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'CN lab record Today 17:00 30 min' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'DBMS assignment Today 30 min' })).toBeVisible();
});

test('mistake book: make flashcards from mistakes, without duplicates the second time', async ({ page }) => {
  await onboard(page);
  await waitForSample(page);
  const { quizzes } = await sampleIds(page);
  await page.goto(`/quiz/${quizzes}`);
  await page.getByTestId('start-quiz').click();
  for (let i = 0; i < 5; i++) {
    await page.getByTestId('option-0').click();
    await page.getByTestId('check-answer').click();
    await page.getByTestId('next-question').click();
  }
  await expect(page.getByText(/of 5 correct/)).toBeVisible();
  const wrong = 5 - Number((await page.getByText(/of 5 correct/).first().textContent())!.match(/(\d) of 5/)![1]);
  test.skip(wrong === 0, 'option A was right every time');
  await page.goto('/mistakes');
  await page.getByTestId('mistake-cards').click();
  await expect(page).toHaveURL(/\/deck\//);
  await expect(page.getByText(`${wrong} cards · ${wrong} due now`).or(page.getByText(`${wrong} card · ${wrong} due now`))).toBeVisible();
  await page.goto('/mistakes');
  await page.getByTestId('mistake-cards').click();
  await expect(page).toHaveURL(/\/deck\//);
  await expect(page.getByText(new RegExp(`^${wrong} cards? · `))).toBeVisible();
});

test('keyboard shortcuts: "?" opens the list, but not while typing', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.getByTestId('home-ask').fill('what is a?');
  await expect(page).not.toHaveURL(/\/shortcuts$/);
  await page.getByTestId('home-ask').blur();
  await page.keyboard.press('Shift+Slash');
  await expect(page).toHaveURL(/\/shortcuts$/);
  await expect(page.getByTestId('shortcut-group')).toHaveCount(5);
  await expect(page.getByText('Undo the last rating')).toBeVisible();
  await both(page, '/shortcuts', findings);
  expect(findings).toEqual([]);
});

test('practise hardest: after five reviewed cards, the forgotten one comes first', async ({ page }) => {
  await onboard(page);
  await page.goto('/deck/new');
  await page.getByTestId('deck-title').fill('DSA — complexities');
  await page.getByTestId('create-deck').click();
  await expect(page).toHaveURL(/\/deck\/(?!new)/);
  const deckUrl = page.url();
  const cards = [['Binary search', 'O(log n)'], ['Merge sort', 'O(n log n)'], ['Heap insert', 'O(log n)'], ['Hash lookup', 'O(1) average'], ['BFS', 'O(V + E)']];
  for (const [front, back] of cards) {
    await page.getByTestId('add-card').click();
    await page.getByTestId('card-front').fill(front!);
    await page.getByTestId('card-back').fill(back!);
    await page.getByTestId('save-card').click();
  }
  await expect(page.getByTestId('practise-hardest')).toHaveCount(0);
  await page.getByTestId('review-deck').click();
  for (let i = 0; i < 5; i++) {
    await expect(page.getByText(new RegExp(`^Card ${i + 1} of`))).toBeVisible();
    // The deck screen stays mounted behind the review, so look only inside the card.
    const front = await page.getByTestId('flashcard').getByText(/^(Binary search|Merge sort|Heap insert|Hash lookup|BFS)$/).textContent();
    await page.keyboard.press('Space');
    await page.keyboard.press(front === 'Heap insert' ? '1' : '3');
  }
  // Wait until all five reviews are saved before reloading.
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise<number>((resolve) => {
            const req = indexedDB.open('learnivo');
            req.onsuccess = () => {
              const all = req.result.transaction('records').objectStore('records').getAll();
              all.onsuccess = () => resolve((all.result as { collection: string }[]).filter((r) => r.collection === 'reviews').length);
            };
          }),
      ),
    )
    .toBe(5);
  await page.goto(deckUrl);
  await page.getByTestId('practise-hardest').click();
  await expect(page.getByRole('heading', { name: 'Hardest cards' })).toBeVisible();
  await expect(page.getByText(/^Card 1 of 5$/)).toBeVisible();
  await expect(page.getByTestId('flashcard').getByText('Heap insert', { exact: true })).toBeVisible();
});

test('pin a note: it moves to the top of the notes list', async ({ page }) => {
  await onboard(page);
  await waitForSample(page);
  const savedNotes = () =>
    page.evaluate(
      () =>
        new Promise<{ title: string; pinned: boolean }[]>((resolve) => {
          const req = indexedDB.open('learnivo');
          req.onsuccess = () => {
            const all = req.result.transaction('records').objectStore('records').getAll();
            all.onsuccess = () =>
              resolve(
                (all.result as { collection: string; data: string }[])
                  .filter((r) => r.collection === 'notes')
                  .map((r) => JSON.parse(r.data) as { title: string; pinned?: boolean })
                  .map((n) => ({ title: n.title, pinned: !!n.pinned })),
              );
          };
        }),
    );
  await page.goto('/note/new');
  await page.getByTestId('note-title').fill('Pin me later');
  await page.getByTestId('note-body').fill('Written last, so it starts at the top.');
  await page.getByTestId('save-note').click();
  await expect.poll(async () => (await savedNotes()).some((n) => n.title === 'Pin me later')).toBe(true);
  const cards = page.getByRole('button').filter({ hasText: /Pin me later|Deadlocks — quick notes/ });
  await page.goto('/study?tab=notes');
  await expect(cards.first()).toContainText('Pin me later');

  // Pin the older sample note: it moves above the newer one.
  // Open it from the list by title (saved ids are random, so 'the first note' could be either).
  await cards.filter({ hasText: 'Deadlocks — quick notes' }).click();
  await page.getByTestId('note-pin').click();
  await expect(page.getByRole('button', { name: 'Unpin note' })).toBeVisible();
  await expect.poll(async () => (await savedNotes()).filter((n) => n.pinned).length).toBe(1);
  await page.goto('/study?tab=notes');
  await expect(cards.first()).toContainText('Deadlocks — quick notes');
  await expect(page.getByText('Pinned', { exact: true })).toHaveCount(1);
});

test('links between notes: [[Title]] opens the note, a missing one starts it, and backlinks show', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/note/new');
  await page.getByTestId('note-title').fill('Paging');
  await page.getByTestId('note-body').fill('Pages map to frames. The [[TLB]] caches entries.');
  await page.getByTestId('save-note').click();
  await expect(page).toHaveURL(/\/note\/(?!new)/);

  // TLB doesn't exist yet: the link starts a new note with that title.
  await page.getByRole('link', { name: 'TLB' }).click();
  await expect(page).toHaveURL(/\/note\/new\?title=TLB/);
  await expect(page.getByTestId('note-title')).toHaveValue('TLB');
  await page.getByTestId('note-body').fill('Translation lookaside buffer. See [[paging]].');
  await page.getByTestId('save-note').click();
  await expect(page).toHaveURL(/\/note\/(?!new)/);
  await expect(page.locator('[data-testid="linked-from"]:visible')).toContainText('Paging');

  // Case doesn't matter: [[paging]] opens "Paging", which lists TLB as linking to it.
  await page.getByRole('link', { name: 'paging' }).locator('visible=true').click();
  await expect(page.getByRole('heading', { name: 'Paging' })).toBeVisible();
  await expect(page.locator('[data-testid="linked-from"]:visible')).toContainText('TLB');
  await both(page, '/note (links)', findings);
  expect(findings).toEqual([]);
});

test('planner: export dated tasks as a calendar file', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-10T10:00:00') });
  await onboard(page);
  await page.goto('/planner');
  await page.getByTestId('quick-add').fill('DSA lab record fri 5pm weekly');
  await page.getByTestId('quick-add-go').click();
  await expect(page.getByTestId('export-ics')).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-ics').click()]);
  expect(download.suggestedFilename()).toBe('learnivo-study-plan.ics');
  const text = await (await import('node:fs/promises')).readFile((await download.path())!, 'utf8');
  expect(text).toMatch(/^BEGIN:VCALENDAR\r\n/);
  expect(text).toContain('SUMMARY:DSA lab record');
  expect(text).toContain('DTSTART:20261211T170000');
  expect(text).toContain('RRULE:FREQ=WEEKLY');
});

test('deck search: appears for bigger decks, every word must match front or back', async ({ page }) => {
  await onboard(page);
  await page.goto('/deck/new');
  await page.getByTestId('deck-title').fill('Networks — ports');
  await page.getByTestId('create-deck').click();
  await expect(page).toHaveURL(/\/deck\/(?!new)/);
  await page.getByText('Import lines').click();
  const lines = ['HTTP :: port 80', 'HTTPS :: port 443', 'SSH :: port 22', 'FTP :: ports 20 and 21', 'DNS :: port 53', 'SMTP :: port 25', 'POP3 :: port 110', 'IMAP :: port 143', 'Telnet :: port 23', 'DHCP :: ports 67 and 68', 'SNMP :: port 161'];
  await page.getByPlaceholder(/^Deadlock :: a set/).fill(lines.join('\n'));
  await page.getByRole('button', { name: 'Add 11 cards' }).click();
  await expect(page.getByTestId('deck-search')).toBeVisible();
  // Let the import sheet finish closing and all cards render before typing.
  await expect(page.getByText('Import cards from lines')).toBeHidden();
  await expect(page.getByRole('button', { name: /^(SSH|FTP|SMTP|Telnet|HTTPS?|DNS|POP3|IMAP|DHCP|SNMP) / })).toHaveCount(11);
  await page.getByTestId('deck-search').fill('port 2');
  await expect(page.getByTestId('deck-search')).toHaveValue('port 2');
  // Both words must appear: SSH 22, FTP 20 and 21, SMTP 25, Telnet 23.
  await expect(page.getByRole('button', { name: /^(SSH|FTP|SMTP|Telnet|HTTPS?|DNS|POP3|IMAP|DHCP|SNMP) / })).toHaveCount(4);
  await page.getByTestId('deck-search').fill('quantum');
  await expect(page.getByText('No cards match “quantum”.')).toBeVisible();
});
