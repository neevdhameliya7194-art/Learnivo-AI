import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { audit, onboard, waitForSample, type Finding } from './helpers';

test.beforeEach(({ page }) => {
  // Deleting a branch asks for confirmation in a browser dialog.
  page.on('dialog', (d) => void d.accept());
});

const node = (page: Page, name: RegExp) => page.getByTestId(/^mind-node-/).filter({ hasText: name });

async function mapFromSampleNote(page: Page) {
  await onboard(page);
  await waitForSample(page);
  await page.goto('/mindmap');
  await page.getByRole('button', { name: /Deadlocks — quick notes/ }).click();
  await expect(node(page, /Coffman conditions/)).toBeVisible();
}

test('mind map from a note: edit branches, fold, outline, reload, export', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await waitForSample(page);
  await page.goto('/mindmap');
  await audit(page, '/mindmap', 'light', findings);
  await page.getByRole('button', { name: /Deadlocks — quick notes/ }).click();

  // The note's headings and lists became branches, with no AI.
  await expect(page.getByText('Offline extract (not AI)').filter({ visible: true }).first()).toBeVisible();
  for (const label of [/Coffman conditions/, /Avoidance/, /Mutual exclusion/, /Circular wait/]) await expect(node(page, label)).toBeVisible();

  // Add a branch under the centre idea, then rename it and give it a note.
  await node(page, /Deadlocks — quick/).click();
  await page.getByTestId('mind-add').click();
  await page.getByTestId('mind-new-label').fill('Detection');
  await page.getByTestId('mind-add-save').click();
  await node(page, /^Detection$/).click();
  await page.getByTestId('mind-edit').click();
  await page.getByTestId('mind-edit-label').fill('Deadlock detection');
  await page.getByTestId('mind-edit-note').fill('Look for a cycle in the wait-for graph');
  await page.getByTestId('mind-edit-save').click();
  await expect(page.getByText('Look for a cycle in the wait-for graph')).toBeVisible();
  await audit(page, '/mindmap/[id] (map, idea selected)', 'light', findings);

  // Fold a branch away: its four children disappear and a "+4" marker says so.
  await node(page, /Coffman conditions/).click();
  await page.getByRole('button', { name: 'Fold away' }).click();
  await expect(node(page, /Mutual exclusion/)).toHaveCount(0);
  await expect(node(page, /Coffman conditions/)).toContainText('+4');
  await expect(page.getByRole('button', { name: 'Coffman conditions, 4 hidden ideas' })).toBeVisible();

  // The outline holds the same content as a nested list, with the fold kept.
  await page.getByRole('tab', { name: 'Outline' }).click();
  await expect(page.getByRole('button', { name: /Level 1: Deadlock detection/ })).toBeVisible();
  await expect(page.getByText('4 hidden ideas')).toBeVisible();
  await page.getByRole('button', { name: 'Expand Coffman conditions' }).click();
  await expect(page.getByRole('button', { name: /Level 2: Hold and wait/ })).toBeVisible();
  await audit(page, '/mindmap/[id] (outline)', 'light', findings);
  await audit(page, '/mindmap/[id] (outline)', 'dark', findings);

  // Edits are saved on the device.
  await page.reload();
  await expect(node(page, /Deadlock detection/)).toBeVisible();

  // Delete a branch with children (confirmed in a dialog).
  await node(page, /Coffman conditions/).click();
  await page.getByTestId('mind-delete').click();
  await expect(node(page, /Coffman conditions/)).toHaveCount(0);
  await expect(node(page, /Hold and wait/)).toHaveCount(0);

  // Export as an image file and as Markdown.
  const [svg] = await Promise.all([page.waitForEvent('download'), page.getByTestId('mindmap-export-svg').click()]);
  expect(svg.suggestedFilename()).toBe('Deadlocks-quick-notes.svg');
  const svgText = readFileSync(await svg.path(), 'utf8');
  expect(svgText).toMatch(/^<svg[^>]+xmlns="http:\/\/www.w3.org\/2000\/svg"/);
  expect(svgText).toContain('Deadlock detection');
  expect(svgText).not.toContain('<script');
  const [md] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export .md' }).click()]);
  expect(readFileSync(await md.path(), 'utf8')).toContain('- **Deadlock detection**: Look for a cycle in the wait-for graph');

  expect(findings).toEqual([]);
});

test('zoom controls and fit keep the whole map reachable on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mapFromSampleNote(page);
  const zoomText = page.getByText(/^\d+%$/);
  const start = Number((await zoomText.innerText()).replace('%', ''));
  expect(start).toBeLessThanOrEqual(100);
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect(zoomText).not.toHaveText(`${start}%`);
  await page.getByTestId('mindmap-fit').click();
  // After "Fit" every idea is inside the visible map area.
  const viewport = await page.getByTestId('mindmap-viewport').boundingBox();
  for (const box of await page.getByTestId(/^mind-node-/).all()) {
    const b = (await box.boundingBox())!;
    expect(b.x + b.width).toBeLessThanOrEqual(viewport!.x + viewport!.width + 1);
  }
});

test('mind maps open and can be edited offline', async ({ page, context }) => {
  await mapFromSampleNote(page);
  const url = page.url();
  await page.waitForFunction(async () => (await navigator.serviceWorker.getRegistration())?.active?.state === 'activated');
  // The first page load happens before the worker exists; reload so it controls the page.
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.goto(url);
  await expect(node(page, /Coffman conditions/)).toBeVisible();
  await node(page, /Avoidance/).click();
  await page.getByTestId('mind-add').click();
  await page.getByTestId('mind-new-label').fill('Safe state');
  await page.getByTestId('mind-add-save').click();
  await expect(node(page, /Safe state/)).toBeVisible();
  await context.setOffline(false);
});
