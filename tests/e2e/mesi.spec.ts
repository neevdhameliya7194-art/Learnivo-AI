import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The MESI lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('MESI lab: states, bus transactions, flushes, MSI compared, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('snooping');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 343');
  await page.getByTestId('lab-mesi').click();
  await expect(page).toHaveURL(/\/lab\/mesi$/);

  await expect(page.getByTestId('mesi-answer')).toHaveText('6 accesses with MESI: 2 hits, 4 misses, 5 bus transactions, 2 write-backs and 2 copies invalidated. Final: P1 S, P2 I, P3 S.');
  await expect(page.getByTestId('mesi-compare')).toHaveText('MSI would need 6 bus transactions for the same accesses.');
  await expect(page.getByTestId('lab-note')).toHaveText('1. P1 reads: miss (I). BusRd; no other cache has the block, so memory supplies it; P1 loads it in E.');
  await expect(page.getByTestId('mesi-states')).toHaveText('States: P1 E, P2 I, P3 I');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('2. P1 writes: hit in E, so it moves to M without using the bus (now v1).');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('3. P2 reads: miss (I). BusRd; P1 has it in M, so it flushes v1 to memory and moves to S; P2 loads it in S.');
  await expect(page.getByTestId('mesi-states')).toHaveText('States: P1 S, P2 S, P3 I');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('5. P3 writes: hit in S, but other caches may share it, so it sends BusUpgr; P1 and P2 drop to I and P3 moves to M (now v2).');
  await expect(page.getByTestId('mesi-states')).toHaveText('States: P1 I, P2 I, P3 M');
  await expect(page.getByTestId('mesi-counts')).toHaveText('BusRd 4, BusRdX 0, BusUpgr 1: 5 in all.');
  await expect(page.getByTestId('mesi-table')).toContainText('BusUpgr');
  await both(page, '/lab/mesi read then write', findings);

  await page.getByTestId('mesi-example-1').click();
  await expect(page.getByTestId('mesi-answer')).toHaveText('6 accesses with MESI: 1 hit, 5 misses, 5 bus transactions, 4 write-backs and 3 copies invalidated. Final: P1 S, P2 S.');
  await expect(page.getByTestId('mesi-compare')).toHaveText('MSI would need 5 bus transactions for the same accesses.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('2. P2 writes: miss (I). BusRdX; P1 flushes v1 to memory first; P1 drops to I; P2 loads it in M (now v2).');

  await page.getByTestId('mesi-example-2').click();
  await expect(page.getByTestId('mesi-answer')).toHaveText('6 accesses with MSI: 2 hits, 4 misses, 6 bus transactions, 2 write-backs and 2 copies invalidated. Final: P1 S, P2 I, P3 S.');
  await expect(page.getByTestId('lab-note')).toHaveText('1. P1 reads: miss (I). BusRd; no other cache has the block, so memory supplies it; P1 loads it in S (MSI has no E state).');
  await both(page, '/lab/mesi MSI', findings);

  await page.getByTestId('mesi-mesi').click();
  await page.getByTestId('mesi-cores').fill('4');
  await expect(page.getByTestId('mesi-answer')).toHaveText('6 accesses with MESI: 2 hits, 4 misses, 5 bus transactions, 2 write-backs and 2 copies invalidated. Final: P1 S, P2 I, P3 S, P4 I.');

  // Mistakes keep the last answer.
  await page.getByTestId('mesi-ops').fill('R1 W5');
  await expect(page.getByTestId('mesi-error')).toHaveText('"W5" names processor 5, but there are only processors 1 to 4. Showing the last answer that worked.');
  await expect(page.getByTestId('mesi-answer')).toContainText('Final: P1 S, P2 I, P3 S, P4 I.');
  await page.getByTestId('mesi-cores').fill('3');
  await page.getByTestId('mesi-ops').fill('R1 R2 R3 W2');
  await expect(page.getByTestId('mesi-error')).toHaveCount(0);
  await expect(page.getByTestId('mesi-answer')).toHaveText('4 accesses with MESI: 1 hit, 3 misses, 4 bus transactions, 0 write-backs and 2 copies invalidated. Final: P1 I, P2 M, P3 I.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('2. P2 reads: miss (I). BusRd; P1 moves from E to S; memory supplies it; P2 loads it in S.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=mesi&seed=7');
  const set = practiceSet(7, 5, ['mesi']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('MESI cache coherence');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
