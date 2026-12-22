import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The stable matching lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Stable matching lab: proposals, swaps, every stable matching, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('deferred-acceptance');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 551');
  await page.getByTestId('lab-stable').click();
  await expect(page).toHaveURL(/\/lab\/stable$/);

  await expect(page.getByTestId('sb-answer')).toHaveText('Stable matching after 5 proposals: A–X, B–Y, C–Z. There are 2 stable matchings; this is the best for the proposers, and the receivers proposing would give A–Y, B–X, C–Z.');
  await expect(page.getByTestId('lab-note')).toHaveText("1. A proposes to X (A's choice 1). X is free, so X accepts.");
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText("3. C proposes to X (C's choice 1). X prefers A, so X rejects C.");
  await expect(page.getByTestId('sb-ranks')).toHaveText('A: 1   B: 1   C: 3   X: 2   Y: 2   Z: 3');
  await expect(page.getByTestId('sb-stable-1')).toHaveText('A–Y, B–X, C–Z   (receivers propose)');
  await both(page, '/lab/stable two matchings', findings);

  await page.getByTestId('sb-example-3').click();
  await expect(page.getByTestId('sb-answer')).toHaveText('Stable matching after 9 proposals: P1–R3, P2–R4, P3–R1, P4–R2. It is the only stable matching, so it does not matter who proposes.');
  for (let i = 0; i < 5; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText("6. P4 proposes to R2 (P4's choice 2). R2 prefers P4 to P3, so R2 leaves P3, who is free again.");
  await expect(page.getByTestId('sb-table')).toContainText('accepts, drops P1');
  await both(page, '/lab/stable four each', findings);

  await page.getByTestId('sb-example-2').click();
  await expect(page.getByTestId('sb-answer')).toHaveText('Stable matching after 3 proposals: A–X, B–Y, C–Z. There are 3 stable matchings; this is the best for the proposers, and the receivers proposing would give A–Z, B–X, C–Y.');

  // Mistakes keep the last answer.
  await page.getByTestId('sb-receivers').fill('X: B C A\nY: C A B\nZ: A B');
  await expect(page.getByTestId('sb-error')).toHaveText('Z must rank all 3 of A, B, C; 2 are listed. Showing the last answer that worked.');
  await expect(page.getByTestId('sb-answer')).toContainText('There are 3 stable matchings');
  await page.getByTestId('sb-receivers').fill('X: A B C\nY: A B C\nZ: A B C');
  await expect(page.getByTestId('sb-error')).toHaveCount(0);
  await expect(page.getByTestId('sb-answer')).toHaveText('Stable matching after 3 proposals: A–X, B–Y, C–Z. It is the only stable matching, so it does not matter who proposes.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=stable&seed=7');
  const set = practiceSet(7, 5, ['stable']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Stable matching');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
