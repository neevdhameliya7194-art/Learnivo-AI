import { expect, test, type Page } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

// The OS lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('OS lab: CPU scheduling and page replacement give the textbook answers', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('lab-cpu').click();
  await expect(page).toHaveURL(/\/lab\/scheduling$/);

  // Textbook FCFS: bursts 24, 3, 3 → average waiting 17.
  await page.getByTestId('sched-input').fill('0 24\n0 3\n0 3');
  await expect(page.getByTestId('sched-avg-wait')).toHaveText('Average waiting: 17');
  await expect(page.getByTestId('sched-gantt')).toHaveAttribute('aria-label', 'Gantt chart: P1 from 0 to 24, P2 from 24 to 27, P3 from 27 to 30');
  // Round robin with quantum 4 → 5.67.
  await page.getByTestId('sched-rr').click();
  await page.getByTestId('sched-quantum').fill('4');
  await expect(page.getByTestId('sched-avg-wait')).toHaveText('Average waiting: 5.67');
  await expect(page.getByTestId('sched-step').first()).toContainText('P1 is at the front of the queue');
  await page.getByTestId('sched-quantum').fill('0');
  await expect(page.getByText('Quantum must be a whole number from 1 to 20.')).toBeVisible();
  // SRTF with arrivals → 6.5, and the comparison marks it as the lowest.
  await page.getByTestId('sched-input').fill('0 8\n1 4\n2 9\n3 5');
  await page.getByTestId('sched-srtf').click();
  await expect(page.getByTestId('sched-avg-wait')).toHaveText('Average waiting: 6.5');
  await expect(page.getByTestId('sched-compare-srtf')).toHaveText('wait 6.5 · turnaround 13');
  await expect(page.getByText('SRTF · lowest wait')).toBeVisible();
  await expect(page.getByTestId('sched-table')).toContainText('Response');
  // A mistake is explained and the last valid chart stays.
  await page.getByTestId('sched-input').fill('0 8\n1');
  await expect(page.getByText(/Line 2: write arrival and burst/)).toBeVisible();
  await expect(page.getByTestId('sched-avg-wait')).toHaveText('Average waiting: 6.5');
  await page.getByTestId('sched-input').fill('0 10 3\n0 1 1\n0 2 4\n0 1 5\n0 5 2');
  await page.getByTestId('sched-priority').click();
  await expect(page.getByTestId('sched-avg-wait')).toHaveText('Average waiting: 8.2');
  await expect(page.getByTestId('sched-table')).toContainText('Priority');
  await both(page, '/lab/scheduling', findings);

  // Page replacement: the textbook string on 3 frames.
  await page.goto('/lab');
  await page.getByTestId('lab-page').click();
  await expect(page).toHaveURL(/\/lab\/paging$/);
  await expect(page.getByTestId('page-total')).toHaveText('Total: 15 faults in 20 references (75%)');
  await expect(page.getByTestId('page-so-far')).toHaveText('So far: 1 fault, 0 hits');
  await expect(page.getByTestId('lab-note')).toContainText('7 is not in memory: fault. Frame 1 is empty');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toContainText('7 has been in memory the longest and is replaced');
  await page.getByTestId('page-lru').click();
  await expect(page.getByTestId('page-total')).toContainText('12 faults');
  await page.getByTestId('page-optimal').click();
  await expect(page.getByTestId('page-total')).toContainText('9 faults');
  await expect(page.getByTestId('page-compare-fifo')).toHaveText('15 faults');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('page-so-far')).toHaveText('So far: 9 faults, 11 hits');
  // Belady's anomaly with FIFO.
  await page.getByTestId('page-input').fill('1 2 3 4 1 2 5 1 2 3 4 5');
  await page.getByTestId('page-fifo').click();
  await expect(page.getByTestId('page-total')).toContainText('9 faults');
  await page.getByTestId('page-frames-4').click();
  await expect(page.getByTestId('page-total')).toContainText('10 faults');
  await page.getByTestId('page-clock').click();
  await expect(page.getByText('7·1 = page 7, reference bit 1')).toBeVisible();
  await page.getByTestId('page-input').fill('1 2 x 300');
  await expect(page.getByText('Page numbers must be whole numbers from 0 to 99.')).toBeVisible();
  await page.getByTestId('page-input').fill('1 2 3 1 4 5');
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/paging', findings);

  expect(findings).toEqual([]);
});

test('OS lab: Banker’s algorithm and disk scheduling give the textbook answers', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('lab-deadlock').click();
  await expect(page).toHaveURL(/\/lab\/bankers$/);
  await expect(page.getByTestId('bank-result')).toHaveText('Safe sequence: P1 → P3 → P4 → P0 → P2');
  await expect(page.getByTestId('bank-need')).toContainText('Need = Max − Allocation');
  await expect(page.getByTestId('bank-step').nth(1)).toHaveText('P1: Need (1, 2, 2) ≤ Work (3, 3, 2), so it can finish and release (2, 0, 0). Work = (5, 3, 2).');
  // Request P1 (1,0,2) is granted; P0 asking for more than Available must wait.
  await expect(page.getByTestId('bank-request-result')).toContainText('so the request is granted');
  await page.getByTestId('bank-proc-0').click();
  await page.getByTestId('bank-request').fill('4 0 0');
  await expect(page.getByTestId('bank-request-result')).toContainText('more than Available (3, 3, 2): P0 must wait');
  await page.getByTestId('bank-request').fill('4 0');
  await expect(page.getByText('Write 3 whole numbers, one per resource type.')).toBeVisible();
  // An unsafe state.
  await page.getByTestId('bank-available').fill('0 0 0');
  await expect(page.getByTestId('bank-result')).toHaveText('Unsafe state: no safe sequence');
  await expect(page.getByTestId('bank-step').last()).toContainText('The state is unsafe (deadlock is possible).');
  await page.getByTestId('bank-max').fill('7 5 3\n3 2 2');
  await expect(page.getByText(/Allocation has 5 lines but Max has 2/)).toBeVisible();
  await both(page, '/lab/bankers', findings);

  await page.goto('/lab');
  await page.getByTestId('lab-disk').click();
  await expect(page).toHaveURL(/\/lab\/disk$/);
  await expect(page.getByTestId('disk-total')).toHaveText('Total head movement: 640 cylinders');
  await page.getByTestId('disk-sstf').click();
  await expect(page.getByTestId('disk-total')).toHaveText('Total head movement: 236 cylinders');
  await expect(page.getByTestId('disk-order')).toHaveText('Order: 53 → 65 → 67 → 37 → 14 → 98 → 122 → 124 → 183');
  await page.getByTestId('disk-scan').click();
  await page.getByRole('tab', { name: /Head moving down/ }).click();
  await expect(page.getByTestId('disk-total')).toHaveText('Total head movement: 236 cylinders');
  await expect(page.getByTestId('disk-step').first()).toHaveText('53 → 37: 16 cylinders (on the way down).');
  await page.getByRole('tab', { name: /Head moving up/ }).click();
  await page.getByTestId('disk-cscan').click();
  await expect(page.getByTestId('disk-total')).toHaveText('Total head movement: 382 cylinders');
  await page.getByTestId('disk-look').click();
  await expect(page.getByTestId('disk-total')).toHaveText('Total head movement: 299 cylinders');
  await page.getByTestId('disk-clook').click();
  await expect(page.getByTestId('disk-total')).toHaveText('Total head movement: 322 cylinders');
  await expect(page.getByTestId('disk-compare-fcfs')).toHaveText('640 cylinders');
  await expect(page.getByTestId('disk-step').last()).toContainText('= 322 cylinders.');
  await page.getByTestId('disk-head').fill('500');
  await expect(page.getByTestId('disk-error')).toHaveText('Head position must be a whole number from 0 to 199.');
  await expect(page.getByTestId('disk-total')).toHaveText('Total head movement: 322 cylinders');
  await page.getByTestId('disk-head').fill('53');
  await both(page, '/lab/disk', findings);

  expect(findings).toEqual([]);
});
