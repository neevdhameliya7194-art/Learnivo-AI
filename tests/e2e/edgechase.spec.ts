import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// This lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Edge chasing lab: probes step by step, no cycle, waiting for a cycle, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('probes along');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 819');
  await page.getByTestId('lab-edge').click();
  await expect(page).toHaveURL(/\/lab\/edgechase$/);

  await expect(page.getByTestId('ec-answer')).toHaveText('Deadlock: P1 → P2 → P3 → P4 → P5 → P6 → P1. Found with 3 probes between sites.');
  await expect(page.getByTestId('lab-note')).toHaveText('P1 at site 1 has waited too long, so it asks: am I waiting for myself?');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Probe (1, 2, 3) goes from site 1 to site 2. P3 is blocked too, so the chase goes on from it.');
  await expect(page.getByTestId('ec-count')).toHaveText('Probes sent so far: 1. Reached: P1, P2, P3.');
  await both(page, '/lab/edgechase midway', findings);
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Probe (1, 6, 1) goes from site 3 to site 1. P1 started this check, so it is waiting for itself: deadlock.');
  await both(page, '/lab/edgechase deadlock found', findings);
  await page.getByTestId('ec-example-1').click();
  await expect(page.getByTestId('ec-answer')).toHaveText('P1 is not on a cycle. 3 probes were sent.');
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/edgechase no cycle', findings);
  await page.getByTestId('ec-example-2').click();
  await expect(page.getByTestId('ec-answer')).toHaveText('P1 is not on a cycle. 2 probes were sent, but it waits for a deadlock: P2 → P3 → P4 → P2.');
  await page.getByTestId('ec-example-3').click();
  await expect(page.getByTestId('ec-answer')).toHaveText('Deadlock: P1 → P2 → P3 → P1. Found with 1 probe between sites.');

  // Mistakes keep the last answer.
  await page.getByTestId('ec-waits').fill('1>9');
  await expect(page.getByTestId('ec-error')).toHaveText('Process 9 is not at any site. Showing the last answer that worked.');
  await expect(page.getByTestId('ec-answer')).toContainText('P1 → P2 → P3 → P1');
  await page.getByTestId('ec-waits').fill('1>4 4>1');
  await expect(page.getByTestId('ec-error')).toHaveCount(0);
  await expect(page.getByTestId('ec-answer')).toHaveText('Deadlock: P1 → P4 → P1. Found with 2 probes between sites.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=edgechase&seed=7');
  const set = practiceSet(7, 5, ['edgechase']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Edge chasing for distributed deadlock');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
