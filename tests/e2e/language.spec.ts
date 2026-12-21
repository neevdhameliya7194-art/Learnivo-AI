import { expect, test, type Page } from '@playwright/test';
import { auditBoth, onboard, type Finding } from './helpers';

/**
 * AI answer language (Profile → Study preferences): Hindi or Hinglish adds `answerLanguage` to AI
 * requests; English (the default) sends no field at all. The AI itself is mocked.
 */

const sse = ['data: {"type":"meta","provider":"Test AI","model":"test","requestId":"r1"}', '', 'data: {"type":"delta","text":"Mocked answer."}', '', 'data: {"type":"done"}', '', ''].join('\n');

test.beforeEach(async ({ page }) => {
  await page.route('**/api/health', (r) => r.fulfill({ json: { ok: true, version: 'test', time: new Date().toISOString(), aiConfigured: true, guestsAllowed: true } }));
});

/** Sends one tutor message and returns the JSON body the app posted to /api/ai/chat. */
async function ask(page: Page, bodies: Record<string, unknown>[], text: string) {
  const before = bodies.length;
  await page.getByRole('tab', { name: 'AI Tutor' }).click();
  await page.getByTestId('tutor-input').fill(text);
  await page.getByTestId('tutor-send').click();
  await expect.poll(() => bodies.length).toBe(before + 1);
  await expect(page.getByText('Mocked answer.').last()).toBeVisible();
  return bodies[before]!;
}

test('AI answer language: Hindi and Hinglish are sent with AI requests, English sends nothing extra', async ({ page }) => {
  const findings: Finding[] = [];
  const bodies: Record<string, unknown>[] = [];
  await page.route('**/api/ai/**', (r) => {
    const url = r.request().url();
    if (!url.includes('/api/ai/chat')) return r.abort();
    bodies.push(r.request().postDataJSON() as Record<string, unknown>);
    return r.fulfill({ headers: { 'Content-Type': 'text/event-stream' }, body: sse });
  });
  await onboard(page);

  // Default: English, nothing added.
  const first = await ask(page, bodies, 'What is a stack?');
  expect(first).not.toHaveProperty('answerLanguage');

  // Profile → AI answer language → Hindi.
  await page.getByRole('tab', { name: 'Profile' }).click();
  const section = page.getByTestId('ai-language');
  await expect(section).toContainText('AI answer language');
  await expect(page.getByTestId('ai-language-en')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('ai-language-hi').click();
  await expect(page.getByTestId('ai-language-hi')).toHaveAttribute('aria-pressed', 'true');
  await expect(section).toContainText('AI answers in simple Hindi (Devanagari).');
  await section.scrollIntoViewIfNeeded();
  await auditBoth(page, '/profile (AI answer language)', findings);
  const hindi = await ask(page, bodies, 'What is a queue?');
  expect(hindi.answerLanguage).toBe('hi');

  // The choice is saved on the device.
  await page.reload();
  await page.getByRole('tab', { name: 'Profile' }).click();
  await expect(page.getByTestId('ai-language-hi')).toHaveAttribute('aria-pressed', 'true');

  await page.getByTestId('ai-language-hinglish').click();
  const hinglish = await ask(page, bodies, 'What is recursion?');
  expect(hinglish.answerLanguage).toBe('hinglish');

  await page.getByRole('tab', { name: 'Profile' }).click();
  await page.getByTestId('ai-language-en').click();
  await expect(page.getByTestId('ai-language')).toContainText('AI answers are in English.');
  const english = await ask(page, bodies, 'What is a heap?');
  expect(english).not.toHaveProperty('answerLanguage');
  expect(findings).toEqual([]);
});
