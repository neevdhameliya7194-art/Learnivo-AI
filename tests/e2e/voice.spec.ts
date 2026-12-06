import path from 'node:path';
import { expect, test } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

// Speech to text is answered with a fixed transcript; the lecture file is a speech clip made with
// Windows' built-in voice (tests/e2e/fixtures). Chrome's fake microphone stands in for a real one.
test.use({ launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] }, permissions: ['microphone'] });

const LECTURE = path.join(__dirname, 'fixtures', 'lecture-deadlocks.wav');
const transcript = {
  text: 'Today we study deadlocks in operating systems. A deadlock needs four conditions at the same time.',
  durationSec: 24.2,
  language: 'English',
  segments: [
    { start: 0, end: 2.8, text: 'Today we study deadlocks in operating systems.' },
    { start: 3.7, end: 11.8, text: 'A deadlock needs four conditions at the same time, mutual exclusion, hold and wait, no preemption, and circular wait.' },
    { start: 60.5, end: 70, text: 'For example, if every process requests resources in a fixed order, circular wait cannot happen.' },
  ],
  remainingSeconds: 1775,
};
const notes = {
  title: 'Deadlocks',
  summary: 'A deadlock happens when processes wait on each other forever; it needs four conditions.',
  keyConcepts: [{ term: 'Circular wait', explanation: 'Each process waits for a resource held by the next.' }],
  formulas: [],
  examples: ['Ordering resources prevents circular wait.'],
  commonMistakes: [],
};

test.beforeEach(async ({ page }) => {
  page.on('dialog', (d) => void d.accept());
  await page.route('**/api/health', (r) => r.fulfill({ json: { ok: true, version: 'test', time: new Date().toISOString(), aiConfigured: true, guestsAllowed: true } }));
});

test('lecture: permission first → import audio → timestamped transcript → notes → reload', async ({ page }) => {
  const findings: Finding[] = [];
  const uploads: { url: string; bytes: number; head: string }[] = [];
  let notesSource = '';
  await page.route('**/api/ai/transcribe**', async (r) => {
    const body = r.request().postDataBuffer()!;
    uploads.push({ url: r.request().url(), bytes: body.length, head: body.subarray(0, 4).toString('latin1') });
    return r.fulfill({ json: transcript });
  });
  await page.route('**/api/ai/generate', (r) => {
    notesSource = (r.request().postDataJSON() as { sourceText: string }).sourceText;
    return r.fulfill({ json: { kind: 'notes', data: notes, meta: { provider: 'Test AI', model: 'test' } } });
  });
  await onboard(page);
  await page.goto('/tools');
  await page.getByText('Lecture to notes').click();
  await expect(page).toHaveURL(/\/lecture$/);
  await audit(page, '/lecture (empty)', 'light', findings);

  // Nothing can be recorded or imported until the student confirms permission.
  await expect(page.getByTestId('lecture-import')).toBeDisabled();
  await expect(page.getByTestId('lecture-record')).toBeDisabled();
  await page.getByRole('switch', { name: /I have permission/ }).click();
  await page.getByTestId('lecture-title').fill('OS — Deadlocks');
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByTestId('lecture-import').click()]);
  await chooser.setFiles(LECTURE);

  await expect(page).toHaveURL(/\/lecture\/[^/]+$/);
  expect(uploads).toHaveLength(1);
  expect(uploads[0]!.url).toMatch(/purpose=lecture&requestId=[0-9a-f-]{36}&language=en/);
  expect(uploads[0]!.head).toBe('RIFF');
  expect(uploads[0]!.bytes).toBe(776046);
  await expect(page.getByTestId('lecture-transcript')).toContainText('0:00');
  await expect(page.getByTestId('lecture-transcript')).toContainText('1:00');
  await expect(page.getByText('Speech to text · Groq Whisper')).toBeVisible();
  await audit(page, '/lecture/[id]', 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, '/lecture/[id]', 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });

  await page.getByTestId('lecture-make').click();
  await expect(page.getByText('Open notes')).toBeVisible();
  expect(notesSource).toContain('[0:00] Today we study deadlocks in operating systems.');
  expect(notesSource).toContain('[1:00] For example');

  await page.getByText('Open notes').click();
  await expect(page).toHaveURL(/\/note\//);
  await page.waitForTimeout(1200);
  await page.goto('/lecture');
  await expect(page.getByTestId('lecture-item')).toContainText('OS — Deadlocks');
  await expect(page.getByTestId('lecture-item')).toContainText('1 made from it');
  expect(findings).toEqual([]);
});

test('voice tutor: speak a question into the message box, then hear the answer read aloud', async ({ page }) => {
  let upload: { url: string; head: number[] } | null = null;
  await page.route('**/api/ai/transcribe**', (r) => {
    upload = { url: r.request().url(), head: [...r.request().postDataBuffer()!.subarray(0, 4)] };
    return r.fulfill({ json: { ...transcript, text: 'What is a deadlock?', durationSec: 2, segments: [{ start: 0, end: 2, text: 'What is a deadlock?' }] } });
  });
  await page.route('**/api/ai/chat', (r) =>
    r.fulfill({
      headers: { 'Content-Type': 'text/event-stream' },
      body: ['data: {"type":"meta","provider":"Test AI","model":"test","requestId":"r1"}', '', 'data: {"type":"delta","text":"A **deadlock** is when processes wait on each other forever."}', '', 'data: {"type":"done"}', '', ''].join('\n'),
    }),
  );
  await onboard(page);
  await page.getByRole('tab', { name: 'AI Tutor' }).click();
  await page.getByTestId('voice-start').click();
  await expect(page.getByTestId('voice-stop')).toBeVisible();
  await page.waitForTimeout(1500);
  await page.getByTestId('voice-stop').click();
  // The words land in the message box for the student to check; nothing is sent by itself.
  await expect(page.getByTestId('tutor-input')).toHaveValue('What is a deadlock?');
  expect(upload!.url).toMatch(/purpose=voice/);
  expect(upload!.head).toEqual([0x1a, 0x45, 0xdf, 0xa3]); // a WebM recording from the browser

  await page.getByTestId('tutor-send').click();
  await expect(page.getByText(/processes wait on each other forever/)).toBeVisible();
  await page.evaluate(() => {
    (window as unknown as { spoken: string[] }).spoken = [];
    const orig = window.speechSynthesis.speak.bind(window.speechSynthesis);
    window.speechSynthesis.speak = (u: SpeechSynthesisUtterance) => {
      (window as unknown as { spoken: string[] }).spoken.push(u.text);
      orig(u);
    };
  });
  await page.getByTestId('read-aloud').last().click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { spoken: string[] }).spoken.join(' '))).toContain('A deadlock is when processes wait');
  await page.getByTestId('read-aloud-stop').last().click();
  await expect(page.getByTestId('read-aloud').last()).toBeVisible();
});
