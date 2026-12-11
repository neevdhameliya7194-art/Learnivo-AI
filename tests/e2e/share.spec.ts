import { expect, test } from '@playwright/test';
import { onboard, sampleIds, waitForSample } from './helpers';

// On a computer, "Share" on a note copies the text (phones and tablets get the share sheet).
test('note: Share copies the note on a computer', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await onboard(page);
  await waitForSample(page);
  const ids = await sampleIds(page);
  await page.goto(`/note/${ids.notes}`);
  await page.getByTestId('note-share').click();
  await expect(page.getByText('Copied. Paste it wherever you want to share it.')).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  const title = (await page.getByRole('heading').first().textContent())?.trim() ?? '';
  expect(copied.startsWith(title)).toBe(true);
  expect(copied.length).toBeGreaterThan(title.length + 20);
});
