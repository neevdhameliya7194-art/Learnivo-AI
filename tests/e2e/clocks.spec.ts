import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The logical clocks lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Lamport and vector clock lab: timestamps, happened-before, concurrency, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('lamport');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 136');
  await page.getByTestId('lab-lamport').click();
  await expect(page).toHaveURL(/\/lab\/clocks$/);

  await expect(page.getByTestId('lc-table')).toContainText('[2, 3, 1]');
  await expect(page.getByTestId('lc-why').nth(3)).toHaveText("d (P2): receive m1 from P1: L = max(1, 2) + 1 = 3; V = max([0, 1, 0], [2, 0, 0]) then add 1 to P2's entry");
  await expect(page.getByTestId('lc-relation')).toHaveText('g ∥ f: concurrent, since neither vector is ≤ the other ([3, 0, 0] and [2, 3, 1]). Lamport: L(g) = 3, L(f) = 5. Different Lamport times do not mean one happened first.');
  await page.getByTestId('lc-a').fill('a');
  await expect(page.getByTestId('lc-relation')).toHaveText('a → f: a happened before f, because [1, 0, 0] ≤ [2, 3, 1] in every entry. Lamport: L(a) = 1, L(f) = 5.');
  await page.getByTestId('lc-a').fill('zz');
  await expect(page.getByTestId('lc-relation')).toHaveText('Type two event names from the list (a, b, c, d, e, f, g).');
  await both(page, '/lab/clocks chain', findings);

  await page.getByTestId('lc-example-1').click();
  await expect(page.getByTestId('lc-relation')).toContainText('a ∥ b: concurrent');
  await page.getByTestId('lc-example-2').click();
  await expect(page.getByTestId('lc-table')).toContainText('P4');
  await both(page, '/lab/clocks four processes', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('lc-events').fill('P1 a\nP2 b recv m1');
  await expect(page.getByTestId('lc-error')).toContainText('Line 2: message m1 is received before it is sent. Put the send first.');
  await expect(page.getByTestId('lc-table')).toContainText('P4');
  await page.getByTestId('lc-events').fill('P1 a send m1\nP2 b recv m1');
  await expect(page.getByTestId('lc-error')).toHaveCount(0);
  await expect(page.getByTestId('lc-why').nth(1)).toContainText('L = max(0, 1) + 1 = 2');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=clocks&seed=7');
  const set = practiceSet(7, 5, ['clocks']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Lamport timestamps');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
