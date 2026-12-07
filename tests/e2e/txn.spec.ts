import { expect, test, type Page } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

// The transactions lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('transactions lab: precedence graph, view serializability and recoverability', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('lab-transaction').click();
  await expect(page).toHaveURL(/\/lab\/transactions$/);

  // A serializable schedule with a dirty read.
  await expect(page.getByTestId('tx-conflict')).toHaveText('Conflict serializable: yes');
  await expect(page.getByTestId('tx-edge')).toHaveText('T1 → T2, because R1(A) (step 1) comes before W2(A) (step 4).');
  await expect(page.getByTestId('tx-conflict-why')).toHaveText('The graph has no cycle. Equivalent serial order: T1 → T2.');
  await expect(page.getByTestId('tx-view')).toHaveText('View serializable: yes');
  await expect(page.getByTestId('tx-recovery')).toHaveText('Recoverability: recoverable');
  await expect(page.getByTestId('tx-reason').nth(1)).toContainText('Not cascadeless: R2(A) (step 3) is a dirty read of A from T1');
  await expect(page.getByTestId('tx-table')).toContainText('commit');
  await both(page, '/lab/transactions serializable', findings);

  // The lost update: a cycle, and not view serializable either.
  await page.getByTestId('tx-example-1').click();
  await expect(page.getByTestId('tx-conflict')).toHaveText('Conflict serializable: no');
  await expect(page.getByTestId('tx-edge')).toHaveCount(2);
  await expect(page.getByTestId('tx-conflict-why')).toHaveText('The graph has the cycle T1 → T2 → T1, so no serial order agrees with every conflict.');
  await expect(page.getByTestId('tx-view')).toHaveText('View serializable: no');
  await both(page, '/lab/transactions cycle', findings);

  // View serializable through blind writes.
  await page.getByTestId('tx-example-2').click();
  await expect(page.getByTestId('tx-conflict')).toHaveText('Conflict serializable: no');
  await expect(page.getByTestId('tx-view')).toHaveText('View serializable: yes');
  await expect(page.getByTestId('tx-view-why')).toContainText('the serial order T1 → T2 → T3. This needs blind writes (W2(A), W3(A))');

  // Not recoverable.
  await page.getByTestId('tx-example-3').click();
  await expect(page.getByTestId('tx-recovery')).toHaveText('Recoverability: not recoverable');
  await expect(page.getByTestId('tx-reason').nth(2)).toHaveText('Not recoverable: T2 commits (step 5) after reading A from T1, before T1 commits (step 6). A committed transaction cannot be undone.');

  // Typed schedules: strict, no commits, an abort, and a mistake that keeps the last answer.
  await page.getByTestId('tx-schedule').fill('r1(a) w1(a) c1 r2(a) w2(a) c2');
  await expect(page.getByTestId('tx-recovery')).toHaveText('Recoverability: strict');
  await page.getByTestId('tx-schedule').fill('R1(A) R2(A) W1(A) W2(A) A2 C1');
  await expect(page.getByTestId('tx-aborted')).toContainText('T2 aborted');
  await expect(page.getByTestId('tx-conflict')).toHaveText('Conflict serializable: yes');
  await page.getByTestId('tx-schedule').fill('R1(A) W2(A)');
  await expect(page.getByTestId('tx-recovery')).toHaveText('Recoverability: not classified');
  await expect(page.getByTestId('tx-reason')).toContainText('Add the commits');
  await page.getByTestId('tx-schedule').fill('R1(A) C1 W1(A)');
  await expect(page.getByText('T1 has already committed (step 2), so W1(A) cannot come after it.')).toBeVisible();
  await expect(page.getByTestId('tx-recovery')).toHaveText('Recoverability: not classified');
  expect(findings).toEqual([]);
});
