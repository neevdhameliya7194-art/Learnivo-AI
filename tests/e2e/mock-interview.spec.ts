import { expect, test } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

// The AI interviewer is a fixed test reply per step; nothing here reaches the internet.
type Turn = { role: 'interviewer' | 'candidate'; text: string; kind?: string; topic?: string };
type Body = { phase: 'turn' | 'report'; topics: string[]; questionCount: number; role?: string; turns: Turn[] };

const report = {
  competencies: [
    { id: 'accuracy', score: 4, comment: 'Correct definitions of polymorphism.' },
    { id: 'depth', score: 3, comment: 'Examples were brief.' },
    { id: 'clarity', score: 4, comment: 'Answers were well structured.' },
    { id: 'reasoning', score: 3, comment: 'Handled the follow-up reasonably.' },
  ],
  questions: [
    { number: 1, verdict: 'strong', feedback: 'Clear definition with a good example.', idealPoints: ['Compile-time vs run-time polymorphism', 'Overloading and overriding example'] },
    { number: 2, verdict: 'unanswered', feedback: 'This question was skipped.', idealPoints: ['Ownership of a project', 'What you learned'] },
    { number: 3, verdict: 'unanswered', feedback: 'The interview ended before this answer.', idealPoints: ['The situation', 'How you resolved it'] },
  ],
  strengths: ['Structured definitions'],
  improvements: ['Prepare two project stories for HR questions'],
  summary: 'A good start on OOP; prepare HR stories before the real interview.',
};

test('mock interview: setup → question, follow-up, skip → scorecard with XP, then listed', async ({ page }) => {
  const findings: Finding[] = [];
  const sent: Body[] = [];
  let failNext = false;
  await page.route('**/api/health', (r) => r.fulfill({ json: { ok: true, version: 'test', time: new Date().toISOString(), aiConfigured: true, guestsAllowed: true } }));
  await page.route('**/api/usage', (r) => r.fulfill({ json: { aiConfigured: true, providers: [], dailyLimit: 40, usedToday: 37, remainingToday: 3, resetsAt: new Date().toISOString() } }));
  await page.route('**/api/ai/interview', async (r) => {
    const body = r.request().postDataJSON() as Body;
    sent.push(body);
    if (failNext) {
      failNext = false;
      return r.fulfill({ status: 502, json: { error: { code: 'bad_ai_output', message: 'The AI reply could not be used. Please try again.' } } });
    }
    if (body.phase === 'report') return r.fulfill({ json: { data: report, meta: { provider: 'groq' } } });
    const n = body.turns.length;
    if (n === 0) return r.fulfill({ json: { data: { reply: 'Hello, welcome.', question: 'What is polymorphism?', kind: 'main', topic: 'oop' }, meta: { provider: 'groq' } } });
    if (n === 2) return r.fulfill({ json: { data: { reply: 'Okay.', question: 'Can you give an example from code?', kind: 'followup', topic: 'oop' }, meta: { provider: 'groq' } } });
    if (n === 4) return r.fulfill({ json: { data: { reply: 'Thanks.', question: 'Tell me about a project you are proud of.', kind: 'main', topic: 'hr' }, meta: { provider: 'groq' } } });
    return r.fulfill({ json: { data: { reply: 'Okay.', question: 'Describe a time you disagreed with a teammate.', kind: 'main', topic: 'hr' }, meta: { provider: 'groq' } } });
  });

  await onboard(page);
  await page.goto('/placement');
  await page.getByTestId('placement-mock-interview').click();
  await expect(page).toHaveURL(/\/placement\/mock-interview$/);
  // Choose OOP and HR only, 3 questions; the allowance warning shows before anything is sent.
  await page.getByTestId('mi-topic-dbms').click();
  await page.getByRole('tab', { name: /^3 questions/ }).click();
  await expect(page.getByTestId('mi-budget')).toHaveText(/up to 6 AI requests.*you have 3 left today/);
  await expect(page.getByTestId('mi-allowance')).toBeVisible();
  await audit(page, '/placement/mock-interview', 'light', findings);
  await page.getByTestId('mi-role').fill('SDE intern');
  await page.getByTestId('mi-start').click();
  await expect(page).toHaveURL(/\/placement\/mock-interview\/[\w-]+$/);

  await expect(page.getByText('What is polymorphism?')).toBeVisible();
  await expect(page.getByTestId('mi-progress')).toHaveText('Question 1 of 3');
  expect(sent[0]).toMatchObject({ phase: 'turn', topics: ['oop', 'hr'], questionCount: 3, role: 'SDE intern', turns: [] });
  await expect(page.getByTestId('mi-send')).toBeDisabled();
  await page.getByTestId('mi-input').fill('One interface, many forms: overloading at compile time and overriding at run time.');
  failNext = true;
  await page.getByTestId('mi-send').click();
  // A failed turn waits for "Try again"; the answer is kept.
  await expect(page.getByTestId('mi-error')).toHaveText(/could not be used/);
  await page.getByTestId('mi-retry').click();
  await expect(page.getByText('Can you give an example from code?')).toBeVisible();
  await expect(page.getByTestId('mi-progress')).toHaveText('Question 1 of 3 · follow-up');
  await audit(page, '/placement/mock-interview/[id] (room)', 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, '/placement/mock-interview/[id] (room)', 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });

  await page.getByTestId('mi-input').fill('A Shape base class with area() overridden in Circle and Square.');
  await page.getByTestId('mi-send').click();
  await expect(page.getByText('Tell me about a project you are proud of.')).toBeVisible();
  await page.getByTestId('mi-skip').click();
  await expect(page.getByText('Skipped')).toBeVisible();
  // Third question: end early instead (the browser confirm is accepted); the open question counts as skipped.
  await expect(page.getByText('Describe a time you disagreed with a teammate.')).toBeVisible();
  page.once('dialog', (d) => void d.accept());
  await page.getByTestId('mi-end').click();

  await expect(page.getByTestId('mi-score')).toHaveText('3.5 / 5');
  await expect(page.getByText('Good, polish the gaps')).toBeVisible();
  await expect(page.getByText(/not a hiring prediction/)).toBeVisible();
  const last = sent.at(-1)!;
  expect(last).toMatchObject({ phase: 'report', questionCount: 3 });
  expect(last.turns.at(-1)).toEqual({ role: 'candidate', text: '(The candidate skipped this question.)' });
  await expect(page.getByTestId('mi-result')).toHaveCount(3);
  await page.getByTestId('mi-result').first().click();
  await expect(page.getByText('Compile-time vs run-time polymorphism')).toBeVisible();
  await expect(page.getByText(/Follow-up “Can you give an example from code\?”: A Shape base class/)).toBeVisible();
  await audit(page, '/placement/mock-interview/[id] (scorecard)', 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, '/placement/mock-interview/[id] (scorecard)', 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });

  await page.goto('/placement/mock-interview');
  await expect(page.getByTestId('mi-item')).toHaveCount(1);
  await expect(page.getByTestId('mi-item')).toContainText('OOP and HR');
  await expect(page.getByTestId('mi-item')).toContainText('3.5/5');
  expect(findings).toEqual([]);
});

test('mock interview: offline shows an honest message and asks again once back', async ({ page }) => {
  let offline = true;
  await page.route('**/api/ai/interview', (r) => (offline ? r.abort() : r.fulfill({ json: { data: { reply: '', question: 'What is a deadlock?', kind: 'main', topic: 'os' }, meta: { provider: 'groq' } } })));
  await onboard(page);
  await page.goto('/placement/mock-interview');
  await page.getByTestId('mi-start').click();
  await expect(page.getByTestId('mi-error')).toHaveText(/needs an internet connection/);
  offline = false;
  await page.getByTestId('mi-retry').click();
  await expect(page.getByText('What is a deadlock?')).toBeVisible();
});
