import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Quine–McCluskey lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Quine–McCluskey lab: tabulation, prime implicant chart, Petrick, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('quine');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 241');
  await page.getByTestId('lab-quine–mccluskey').click();
  await expect(page).toHaveURL(/\/lab\/qm$/);

  await expect(page.getByTestId('qm-answer')).toHaveText("F = A'BD + B'C' + CD': 6 prime implicants, 2 essential, 3 used, 7 literals.");
  await expect(page.getByTestId('qm-col-0')).toContainText('0001');
  await expect(page.getByTestId('qm-col-1')).toContainText('0-01');
  await expect(page.getByTestId('qm-col-2')).toContainText('-00-');
  await expect(page.getByTestId('qm-essential')).toHaveText("Essential: P4 = B'C' (only it covers 9); P6 = CD' (only it covers 14).");
  await expect(page.getByTestId('qm-petrick')).toHaveText("Still to cover: 5, 7. Petrick's method: (P1 + P2)(P2 + P3). Fewest primes, then fewest literals: P2.");
  await both(page, '/lab/qm four variables', findings);

  await page.getByTestId('qm-example-1').click();
  await expect(page.getByTestId('qm-answer')).toHaveText("F = BC'D' + AB' + AC: 4 prime implicants, 2 essential, 3 used, 7 literals.");
  await expect(page.getByTestId('qm-col-0')).toContainText('9d');

  await page.getByTestId('qm-example-2').click();
  await expect(page.getByTestId('qm-essential')).toHaveText('No essential prime implicants: every minterm is covered by at least two primes (a cyclic chart).');
  await expect(page.getByTestId('qm-petrick')).toHaveText("Still to cover: 0, 1, 2, 5, 6, 7. Petrick's method: (P1 + P2)(P1 + P3)(P2 + P4)(P3 + P5)(P4 + P6)(P5 + P6). Fewest primes, then fewest literals: P1 P4 P5 or P2 P3 P6 (equally good; the first is used).");
  await both(page, '/lab/qm cyclic', findings);

  await page.getByTestId('qm-example-3').click();
  await expect(page.getByTestId('qm-answer')).toHaveText("F = A'B'E' + BD'E + ACE: 3 prime implicants, 3 essential, 3 used, 9 literals.");

  // Mistakes keep the last answer.
  await page.getByTestId('qm-minterms').fill('1 1');
  await expect(page.getByTestId('qm-error')).toHaveText('Minterm 1 is listed twice. Showing the last answer that worked.');
  await expect(page.getByTestId('qm-answer')).toContainText("A'B'E' + BD'E + ACE");
  await page.getByTestId('qm-vars').fill('2');
  await page.getByTestId('qm-minterms').fill('3');
  await expect(page.getByTestId('qm-error')).toHaveCount(0);
  await expect(page.getByTestId('qm-answer')).toHaveText('F = AB: 1 prime implicant, 1 essential, 1 used, 2 literals.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=qm&seed=7');
  const set = practiceSet(7, 5, ['qm']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Quine–McCluskey method');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
