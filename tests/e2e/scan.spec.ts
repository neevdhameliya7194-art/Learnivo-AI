import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

// The photo is a generated image of a circuit question (tests/e2e/fixtures). The AI is a fixed
// test reply; nothing here reaches the internet.
const PHOTO = path.join(__dirname, 'fixtures', 'circuit-question.jpg');
const question = 'Q3. A 12 V battery is connected across two resistors $R_1 = 4\\,\\Omega$ and $R_2 = 2\\,\\Omega$ in series. (a) Find the current. (b) Find the voltage across $R_2$.';
const hint = { legible: true, question, topic: 'Series circuits', steps: [{ title: 'First step', text: 'In series, resistances add. What is the total resistance?' }], finalAnswer: '', confidence: 'high', unclear: [], checks: [] };
const solved = {
  ...hint,
  steps: [
    { title: 'Total resistance', text: '$R = R_1 + R_2 = 6\\,\\Omega$' },
    { title: 'Current', text: '$I = V/R = 12/6 = 2$ A' },
    { title: 'Voltage across R2', text: '$V_2 = I R_2 = 4$ V' },
  ],
  finalAnswer: '(a) 2 A (b) 4 V',
  checks: ['$V_1 + V_2$ should equal 12 V'],
};

async function choosePhoto(page: Page) {
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByTestId('scan-library').click()]);
  await chooser.setFiles(PHOTO);
  await expect(page.getByTestId('scan-photo')).toBeVisible();
}

test('scan: photo → hint → full solution from the question text (photo not re-sent) → save to notes', async ({ page }) => {
  const findings: Finding[] = [];
  const sent: { mode: string; image?: string; question?: string; note?: string }[] = [];
  await page.route('**/api/health', (r) => r.fulfill({ json: { ok: true, version: 'test', time: new Date().toISOString(), aiConfigured: true, guestsAllowed: true } }));
  await page.route('**/api/ai/doubt', (r) => {
    const body = r.request().postDataJSON() as { mode: string; image?: string; question?: string; note?: string };
    sent.push(body);
    return r.fulfill({ json: { data: body.mode === 'hint' ? hint : solved, meta: { provider: 'Test AI' } } });
  });
  await onboard(page);
  await page.goto('/tools');
  await page.getByText('Image doubt scanner').click();
  await expect(page).toHaveURL(/\/scan$/);
  await audit(page, '/scan (empty)', 'light', findings);

  await expect(page.getByTestId('scan-send')).toBeDisabled();
  await choosePhoto(page);
  await expect(page.getByText(/KB after shrinking/)).toBeVisible();
  await page.getByTestId('scan-note').fill('Only part (a) please');
  await page.getByTestId('scan-send').click();

  // Hint first (the default): no answer is shown.
  await expect(page).toHaveURL(/\/scan\/[^/]+$/);
  await expect(page.getByTestId('scan-question')).toContainText('A 12 V battery is connected');
  await expect(page.getByText('Hint', { exact: true })).toBeVisible();
  await expect(page.getByTestId('scan-answer')).toHaveCount(0);
  await expect(page.getByText('AI · Test AI').first()).toBeVisible();
  expect(sent[0]).toMatchObject({ mode: 'hint', note: 'Only part (a) please' });
  expect(sent[0]!.image).toMatch(/^data:image\/jpeg;base64,\/9j\//);
  await audit(page, '/scan/[id] (hint)', 'light', findings);

  // The full solution is asked from the question text already read: the photo is not sent again.
  await page.getByTestId('scan-full').click();
  await expect(page.getByTestId('scan-answer')).toContainText('2 A');
  await expect(page.getByTestId('scan-step')).toHaveCount(3);
  expect(sent[1]).toMatchObject({ mode: 'solve', question, note: 'Only part (a) please' });
  expect(sent[1]!.image).toBeUndefined();
  await audit(page, '/scan/[id] (solution)', 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, '/scan/[id] (solution)', 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });

  await page.getByTestId('scan-wrong').click();
  await expect(page.getByText('You marked this wrong')).toBeVisible();

  await page.getByTestId('scan-save-note').click();
  await expect(page).toHaveURL(/\/note\//);
  await expect(page.getByText(/AI solution by Test AI, from a photo/).first()).toBeVisible();

  // Both results are listed after a reload; the photo itself is not stored.
  await page.waitForTimeout(1200);
  await page.goto('/scan');
  await expect(page.getByTestId('scan-item')).toHaveCount(2);
  const stored = await page.evaluate(
    () =>
      new Promise<string>((resolve) => {
        const req = indexedDB.open('learnivo');
        req.onsuccess = () => {
          const all = req.result.transaction('records').objectStore('records').getAll();
          all.onsuccess = () => resolve(JSON.stringify(all.result));
        };
      }),
  );
  expect(stored).not.toContain('data:image');
  expect(findings).toEqual([]);
});

test('scan: offline gives an honest message and saves nothing', async ({ page }) => {
  await page.route('**/api/ai/doubt', (r) => r.abort());
  await onboard(page);
  await page.goto('/scan');
  await choosePhoto(page);
  await page.getByTestId('scan-send').click();
  await expect(page.getByTestId('scan-error')).toHaveText(/needs an internet connection/);
  await expect(page.getByTestId('scan-item')).toHaveCount(0);
});
