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

test('Store buffer lab: results, runs, fences, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('sequential consistency');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 697');
  await page.getByTestId('lab-store').click();
  await expect(page).toHaveURL(/\/lab\/membuf$/);

  await expect(page.getByTestId('sb-answer')).toHaveText('Without store buffers 3 results can happen. Store buffers add 1: r1 = 0, r2 = 0.');
  await expect(page.getByTestId('sb-run')).toHaveText('r1 = 0, r2 = 0: only with store buffers');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('P1 stores x = 1. It waits in the store buffer of P1; nobody else can see it yet.');
  await both(page, '/lab/membuf buffer', findings);
  await page.getByTestId('sb-outcome-1').click();
  await expect(page.getByTestId('sb-run')).toHaveText('r1 = 0, r2 = 1: possible without buffers');

  await page.getByTestId('sb-example-1').click();
  await expect(page.getByTestId('sb-answer')).toHaveText('Without store buffers 3 results can happen. Store buffers add no new result.');
  await page.getByTestId('sb-example-4').click();
  await expect(page.getByTestId('sb-answer')).toContainText('Without store buffers 15 results can happen.');
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/membuf readers', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('sb-example-0').click();
  await page.getByTestId('sb-p1').fill('x = 1; r1 = q');
  await expect(page.getByTestId('sb-error')).toHaveText('"r1 = q" in P1 is not readable. Use x = 1, r1 = y or fence, with the variables x, y, z. Showing the last answer that worked.');
  await expect(page.getByTestId('sb-answer')).toContainText('Store buffers add 1');
  await page.getByTestId('sb-p1').fill('x = 1; fence; r1 = y');
  await expect(page.getByTestId('sb-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=membuf&seed=7');
  const set = practiceSet(7, 5, ['membuf']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Store buffers');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
