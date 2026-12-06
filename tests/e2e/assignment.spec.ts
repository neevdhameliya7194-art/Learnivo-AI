import { expect, test } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

// No AI in these tests: API calls are blocked, so the app must take its labelled offline paths.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
  page.on('dialog', (d) => void d.accept());
});

const DRAFT = `Introduction

Memory management decides where each process lives in physical memory while it runs.

Comparison of paging and segmentation

Paging divides memory into fixed-size frames, so there is no external fragmentation (Silberschatz et al., 2018). Segmentation follows the logical structure of a program.`;

test('assignment guide offline: brief, template plan, draft checks, reload, honest feedback error', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/assignment');
  await audit(page, '/assignment (empty)', 'light', findings);
  await page.getByTestId('assignment-new').click();

  await page.getByTestId('assignment-title').fill('Paging vs segmentation');
  await page.getByTestId('assignment-brief').fill('Compare paging and segmentation for memory management, with examples.');
  await page.getByTestId('assignment-rubric').fill('Comparison of paging and segmentation - 20 marks\nReferences - 5 marks');
  await expect(page.getByText('Found 2 criteria · 25 marks')).toBeVisible();
  await page.getByTestId('assignment-words').fill('600');
  await page.getByTestId('assignment-due').fill('2026-12-20');
  await audit(page, '/assignment/new', 'light', findings);
  await page.getByTestId('assignment-save').click();

  // Brief: the marking scheme and the planner link.
  await expect(page.getByText('Marking scheme · 25 marks')).toBeVisible();
  await page.getByTestId('assignment-planner').click();
  await expect(page.getByText('Deadline added to your planner')).toBeVisible();

  // Plan: AI is unreachable, so a template built from the marking scheme appears, labelled.
  await page.getByRole('tab', { name: 'Plan' }).click();
  await page.getByTestId('assignment-plan').click();
  await expect(page.getByText('Template · not AI')).toBeVisible();
  await expect(page.getByText('2. Comparison of paging and segmentation')).toBeVisible();
  await expect(page.getByText(/doesn’t suggest specific books, papers or links/)).toBeVisible();
  await audit(page, '/assignment/[id] (plan)', 'light', findings);

  // Draft: checks run on the device.
  await page.getByRole('tab', { name: 'Draft' }).click();
  await page.getByTestId('assignment-draft').fill(DRAFT);
  await expect(page.getByTestId('draft-words')).toContainText('of 600 words · under the limit');
  await expect(page.getByText('Outline sections not found yet: Conclusion')).toBeVisible();
  await expect(page.getByText(/1 in-text citation, 0 references listed/)).toBeVisible();
  const own = page.getByRole('checkbox', { name: 'I wrote this in my own words' });
  await own.click();
  await expect(own).toHaveAttribute('aria-checked', 'true');
  await audit(page, '/assignment/[id] (draft)', 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, '/assignment/[id] (draft)', 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });

  // The draft and the tick survive a reload.
  await page.waitForTimeout(1200); // autosave runs 0.6 s after typing stops
  await page.reload();
  await page.getByRole('tab', { name: 'Draft' }).click();
  await expect(page.getByTestId('assignment-draft')).toHaveValue(DRAFT);
  await expect(page.getByRole('checkbox', { name: 'I wrote this in my own words' })).toHaveAttribute('aria-checked', 'true');

  // Feedback needs AI: there is no fake offline version, just a clear message.
  await page.getByRole('tab', { name: 'Feedback' }).click();
  await page.getByTestId('assignment-feedback').click();
  await expect(page.getByText(/Can’t reach the Learnivo server/)).toBeVisible();
  await expect(page.getByTestId('feedback-total')).toHaveCount(0);
  await audit(page, '/assignment/[id] (feedback)', 'light', findings);

  // The deadline is in the planner.
  await page.goto('/planner');
  await expect(page.getByText('Submit: Paging vs segmentation').first()).toBeVisible();

  expect(findings).toEqual([]);
});

test('written-answer practice offline: hidden points, key-word check, try again', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/written');
  await page.getByTestId('written-question').fill('State the four necessary conditions for deadlock.');
  await page.getByRole('button', { name: '7 marks' }).click();
  await page.getByTestId('written-points').fill('Mutual exclusion\nHold and wait\nNo preemption\nCircular wait');
  await audit(page, '/written', 'light', findings);
  await page.getByTestId('written-add').click();

  // Marking points stay hidden while answering, unless the student chooses to peek.
  await expect(page.getByText('Circular wait')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Peek at marking points' })).toBeVisible();

  await page.getByTestId('written-answer').fill('Mutual exclusion: only one process can use a resource. Hold and wait: a process holds one resource while waiting for another.');
  await page.getByTestId('written-mark').click();
  await expect(page.getByText('Key-word check · not AI')).toBeVisible();
  await expect(page.getByTestId('written-total')).toHaveText('4.5 / 7');
  await expect(page.getByText(/can’t tell whether the explanation is right/)).toBeVisible();
  await audit(page, '/written/[id] (marked)', 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, '/written/[id] (marked)', 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });

  await page.getByTestId('written-retry').click();
  await expect(page.getByTestId('written-answer')).toBeEditable();
  await page.waitForTimeout(1200); // saves to the browser database are batched
  await page.goto('/written');
  await expect(page.getByText(/7 marks · not marked yet/)).toBeVisible();

  expect(findings).toEqual([]);
});
