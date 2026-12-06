import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';
import { audit, onboard, waitForSample, type Finding } from './helpers';

test.beforeEach(({ page }) => {
  page.on('dialog', (d) => void d.accept());
});

test('slides from a note (no AI): edit, add a slide, theme, reload, download a real .pptx', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await waitForSample(page);
  await page.goto('/tools');
  await page.getByText('Presentation maker').click();
  await expect(page).toHaveURL(/\/slides$/);
  await audit(page, '/slides', 'light', findings);

  await page.getByRole('button', { name: /Deadlocks — quick notes Instant · no AI/ }).click();
  await expect(page).toHaveURL(/\/slides\/[^/]+$/);
  await expect(page.getByText('Offline extract (not AI)').filter({ visible: true }).first()).toBeVisible();
  const before = await page.getByTestId('slides-chip').count();
  expect(before).toBeGreaterThan(0);

  // Edit the first content slide; the preview follows.
  await page.getByTestId('slides-slide-title').fill('The four Coffman conditions');
  await page.getByTestId('slides-notes').fill('Ask the class for an everyday example of circular wait.');
  await expect(page.getByTestId('slides-preview')).toContainText('The four Coffman conditions');

  // Add a slide after it and fill it in.
  await page.getByTestId('slides-add').click();
  await expect(page.getByTestId('slides-chip')).toHaveCount(before + 1);
  await page.getByTestId('slides-slide-title').fill('Banker’s algorithm');
  await page.getByTestId('slides-bullets').fill('Checks for a safe state\nBefore granting a request');
  await expect(page.getByTestId('slides-preview')).toContainText('Before granting a request');
  await audit(page, '/slides/[id] (editor)', 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, '/slides/[id] (editor)', 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });

  await page.getByRole('tab', { name: 'Light slides' }).click();

  // Edits are saved on the device.
  await page.waitForTimeout(1200);
  await page.reload();
  await expect(page.getByTestId('slides-chip')).toHaveCount(before + 1);
  await expect(page.getByRole('button', { name: /The four Coffman/ })).toBeVisible();

  // The download is a real PowerPoint package with the edits, the notes and the light theme.
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('slides-export-pptx').click()]);
  expect(download.suggestedFilename()).toMatch(/\.pptx$/);
  const zip = unzipSync(new Uint8Array(readFileSync((await download.path())!)));
  expect(Object.keys(zip)[0]).toBe('[Content_Types].xml');
  const slide2 = strFromU8(zip['ppt/slides/slide2.xml']!);
  expect(slide2).toContain('The four Coffman conditions');
  expect(slide2).toContain('<a:srgbClr val="FFFFFF"/>');
  expect(strFromU8(zip['ppt/notesSlides/notesSlide2.xml']!)).toContain('everyday example of circular wait');
  expect(strFromU8(zip['ppt/slides/slide3.xml']!)).toContain('Before granting a request');
  expect(findings).toEqual([]);
});

test('slides with AI: draft from a topic, labelled with the provider', async ({ page }) => {
  let sent: Record<string, unknown> | null = null;
  await page.route('**/api/health', (r) => r.fulfill({ json: { ok: true, version: 'test', time: new Date().toISOString(), aiConfigured: true, guestsAllowed: true } }));
  await page.route('**/api/ai/presentation', (r) => {
    sent = r.request().postDataJSON() as Record<string, unknown>;
    return r.fulfill({
      json: {
        data: {
          title: 'Paging and segmentation',
          subtitle: 'Memory management',
          slides: [
            { title: 'Why virtual memory?', bullets: ['Programs larger than RAM', 'Isolation between processes'], notes: 'Start with a story.' },
            { title: 'Paging', bullets: ['Fixed-size pages and frames', 'Page table maps pages to frames'], notes: '' },
            { title: 'Summary', bullets: ['Paging avoids external fragmentation'], notes: '' },
          ],
        },
        meta: { provider: 'Test AI' },
      },
    });
  });
  await onboard(page);
  await page.goto('/slides');
  await page.getByTestId('slides-topic').fill('Paging and segmentation');
  await page.getByText('5 slides').click();
  await page.getByTestId('slides-generate').click();
  await expect(page).toHaveURL(/\/slides\/[^/]+$/);
  await expect(page.getByText('AI · Test AI').filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText('AI draft: check every fact before presenting.')).toBeVisible();
  await expect(page.getByTestId('slides-chip')).toHaveCount(3);
  expect(sent).toMatchObject({ topic: 'Paging and segmentation', slideCount: 5 });
  expect(sent).not.toHaveProperty('sourceText');
});
