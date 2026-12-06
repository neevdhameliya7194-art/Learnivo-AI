import { expect, test, type Page } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

/** Saves quiz answers straight into the app's local database (as if quizzes had been taken), then reloads. */
async function seedAnswers(page: Page, answers: [topicKey: string, right: number, wrong: number][]) {
  await page.evaluate(async (list) => {
    const now = new Date().toISOString();
    const rows: { collection: string; id: string; data: string }[] = [];
    let n = 0;
    for (const [topicKey, right, wrong] of list) {
      for (let i = 0; i < right + wrong; i++) {
        const id = `e2e-ev-${n++}`;
        rows.push({ collection: 'evidence', id, data: JSON.stringify({ id, topicKey, correct: i < right, source: 'quiz', at: now, createdAt: now, updatedAt: now, version: 1, deletedAt: null }) });
      }
    }
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open('learnivo');
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const tx = req.result.transaction('records', 'readwrite');
        for (const r of rows) tx.objectStore('records').put(r);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      };
    });
  }, answers);
  await page.reload();
}

test('learning order: a suggested foundation is recommended first, and the student can change the order', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.waitForTimeout(900);
  await seedAnswers(page, [
    ['dsa/dynamic programming', 1, 4],
    ['dsa/recursion', 1, 0],
    ['dsa/sorting', 4, 0],
  ]);
  await page.goto('/progress');

  await expect(page.getByText('Learning order', { exact: true })).toBeVisible();
  await expect(page.getByText('Suggested', { exact: true })).toBeVisible();
  await expect(page.getByText(/Learn this first: it is a foundation for Dsa › Dynamic Programming/)).toBeVisible();
  await audit(page, '/progress (learning order)', 'light', findings);

  // Add an own link: Recursion before Sorting.
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByTestId('prereq-topic').filter({ hasText: 'Sorting' }).click();
  await expect(page.getByText('What should come before Sorting?')).toBeVisible();
  await audit(page, '/progress (learning order, editing)', 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, '/progress (learning order, editing)', 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.getByTestId('prereq-first').filter({ hasText: 'Recursion' }).click();
  await expect(page.getByText('Yours', { exact: true })).toBeVisible();

  // Switch the suggestion off: the weak topic itself is recommended again.
  await page.getByRole('button', { name: 'Remove: learn Recursion before Dynamic Programming' }).click();
  await expect(page.getByText('Suggested', { exact: true })).toHaveCount(0);
  await expect(page.getByText(/Learn this first/)).toHaveCount(0);

  // Both changes survive a reload.
  await page.waitForTimeout(600);
  await page.reload();
  await expect(page.getByText('Yours', { exact: true })).toBeVisible();
  await expect(page.getByText('Suggested', { exact: true })).toHaveCount(0);
  expect(findings).toEqual([]);
});
