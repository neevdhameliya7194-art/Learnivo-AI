import path from 'node:path';
import { expect, test } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

// Three page photos (the same fixture image); the AI is a fixed test reply per page number.
// Nothing here reaches the internet.
const PHOTO = path.join(__dirname, 'fixtures', 'circuit-question.jpg');
const page1 = ["# Ohm's law", '', String.raw`The current through a resistor is $I = \frac{V}{R}$.`, '', '- Series resistors add: $R = R_1 + R_2$'].join('\n');
const page3 = 'Kirchhoff’s voltage law: the voltages around a closed loop add up to zero.';

test('scan pages: three photos → read page by page (one unreadable, one retried) → check text → save', async ({ page }) => {
  const findings: Finding[] = [];
  const sent: { page: number; image: string }[] = [];
  let failPage3 = true;
  await page.route('**/api/health', (r) => r.fulfill({ json: { ok: true, version: 'test', time: new Date().toISOString(), aiConfigured: true, guestsAllowed: true } }));
  let left = 2;
  await page.route('**/api/usage', (r) => r.fulfill({ json: { aiConfigured: true, providers: [], dailyLimit: 40, usedToday: 40 - left, remainingToday: left, resetsAt: new Date().toISOString() } }));
  await page.route('**/api/ai/page-scan', (r) => {
    const body = r.request().postDataJSON() as { page: number; image: string };
    sent.push(body);
    if (body.page === 1) return r.fulfill({ json: { data: { legible: true, text: page1, unclear: [], handwritten: false } } });
    if (body.page === 2) return r.fulfill({ json: { data: { legible: false, text: '', unclear: ['The photo is too blurred'] } } });
    if (failPage3) {
      failPage3 = false;
      return r.fulfill({ status: 502, json: { error: { code: 'bad_ai_output', message: 'The AI reply could not be used. Please try again.' } } });
    }
    return r.fulfill({ json: { data: { legible: true, text: page3, unclear: [], handwritten: true } } });
  });
  await onboard(page);
  await page.goto('/import');
  await page.getByTestId('import-scan-pages').click();
  await expect(page).toHaveURL(/\/scan-pages$/);
  await audit(page, '/scan-pages (empty)', 'light', findings);

  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByTestId('pages-library').click()]);
  await chooser.setFiles([PHOTO, PHOTO, PHOTO]);
  await expect(page.getByTestId('pages-item')).toHaveCount(3);
  // The daily allowance is shown before anything is sent.
  await expect(page.getByTestId('pages-allowance')).toHaveText(/only 2 of these 3 pages can be read now/);
  left = 40;
  await page.getByTestId('pages-read').click();

  await expect(page.getByTestId('pages-summary')).toHaveText('1 of 3 pages read · 1 unreadable · 1 not read', { timeout: 15_000 });
  await expect(page.getByText('The photo is too blurred')).toBeVisible();
  await expect(page.getByText('The AI reply could not be used. Please try again.')).toBeVisible();
  expect(sent.map((s) => s.page)).toEqual([1, 2, 3]);
  expect(sent[0]!.image).toMatch(/^data:image\/jpeg;base64,\/9j\//);

  // Only the failed page is sent again.
  await page.getByTestId('pages-read').click();
  await expect(page.getByTestId('pages-summary')).toHaveText('2 of 3 pages read · 1 handwritten · 1 unreadable');
  expect(sent.map((s) => s.page)).toEqual([1, 2, 3, 3]);
  await expect(page.getByTestId('pages-read')).toHaveCount(0);

  // Correct a misread word on page 1.
  await page.getByTestId('pages-check').first().click();
  const box = page.getByTestId('pages-text');
  await box.fill((await box.inputValue()).replace('resistor', 'resistor (checked)'));
  await page.getByTestId('pages-check').first().click();
  await audit(page, '/scan-pages (read)', 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, '/scan-pages (read)', 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });

  await page.getByTestId('pages-title').fill('Circuits class notes');
  await page.getByTestId('pages-save').click();
  await expect(page).toHaveURL(/\/document\//);
  await expect(page.getByText('Text read by AI')).toBeVisible();
  await expect(page.getByTestId('document-ai-read')).toBeVisible();
  await expect(page.getByText(/3 pages · from photos/)).toBeVisible();
  await expect(page.getByText(/resistor \(checked\)/).first()).toBeVisible();
  // Shown formatted: a heading rather than '# …', and the formula typeset with a spoken name.
  await expect(page.getByText("Ohm's law", { exact: true })).toBeVisible();
  await expect(page.getByText("# Ohm's law")).toHaveCount(0);
  await expect(page.getByRole('img', { name: /V over R/ })).toBeVisible();
  await audit(page, '/document (from photos)', 'light', findings);

  // Listed in Study, and the photos themselves are not stored.
  await page.waitForTimeout(1200);
  await page.goto('/study?tab=subjects');
  await page.getByRole('button', { name: 'Documents' }).click();
  await expect(page.getByText('Circuits class notes')).toBeVisible();
  await expect(page.getByText(/PHOTOS · 3 pages/)).toBeVisible();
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
  expect(stored).toContain('Kirchhoff');
  expect(findings).toEqual([]);
});

test('scan pages: offline stops at the first page with an honest message and saves nothing', async ({ page }) => {
  await page.route('**/api/ai/page-scan', (r) => r.abort());
  await onboard(page);
  await page.goto('/scan-pages');
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByTestId('pages-library').click()]);
  await chooser.setFiles([PHOTO, PHOTO]);
  await page.getByTestId('pages-read').click();
  await expect(page.getByTestId('pages-error')).toHaveText(/needs an internet connection/);
  await expect(page.getByTestId('pages-save')).toHaveCount(0);
  await expect(page.getByTestId('pages-read')).toHaveText('Read 2 pages');
});
