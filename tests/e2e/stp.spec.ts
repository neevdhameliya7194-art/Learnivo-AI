import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The spanning tree lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Spanning Tree Protocol lab: root election, port roles, blocked links, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('802.1d');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 272');
  await page.getByTestId('lab-spanning').click();
  await expect(page).toHaveURL(/\/lab\/stp$/);

  await expect(page.getByTestId('stp-answer')).toHaveText('Root bridge A. Blocked: C-D (at D), B-C (at C). Root ports: B→A, C→A, D→B.');
  await expect(page.getByTestId('stp-steps')).toContainText("Link B-C: designated port on B (root path cost 19, tie broken by the lower ID 8192); C's port is blocked.");
  await expect(page.getByTestId('stp-blocked')).toHaveText('3 active links join all 4 bridges; 2 blocked.');
  await both(page, '/lab/stp square', findings);

  await page.getByTestId('stp-example-1').click();
  await expect(page.getByTestId('stp-answer')).toHaveText('Root bridge S2. Blocked: S3-S4 (at S4). Root ports: S1→S2, S3→S2, S4→S5, S5→S1.');
  await expect(page.getByTestId('stp-steps')).toContainText('Root path costs (cheapest total cost to S2): S1 4, S2 0, S3 4, S4 12, S5 8.');
  await page.getByTestId('stp-example-2').click();
  await expect(page.getByTestId('stp-answer')).toHaveText('Root bridge A. Blocked: A-B (at B), B-D (at D). Root ports: B→C, C→A, D→C.');
  await both(page, '/lab/stp fast and slow', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('stp-example-0').click();
  await page.getByTestId('stp-links').fill('A-B 19, A-C 19, B-D 19, C-E 19, B-C 100');
  await expect(page.getByTestId('stp-error')).toContainText('The link C-E uses bridge E, which is not in the bridge list. Showing the last answer that worked.');
  await expect(page.getByTestId('stp-answer')).toContainText('Root bridge A. Blocked: C-D (at D), B-C (at C).');
  await page.getByTestId('stp-links').fill('A-B 19, A-C 19, B-D 19, C-D 4, B-C 100');
  await expect(page.getByTestId('stp-error')).toHaveCount(0);
  await expect(page.getByTestId('stp-answer')).toHaveText('Root bridge A. Blocked: B-D (at D), B-C (at C). Root ports: B→A, C→A, D→C.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=stp&seed=7');
  const set = practiceSet(7, 5, ['stp']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Spanning Tree Protocol');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
