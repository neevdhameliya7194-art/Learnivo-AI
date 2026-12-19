import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The dining philosophers lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Dining philosophers lab: deadlock, ordered forks, the waiter, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('philosophers');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 402');
  await page.getByTestId('lab-dining').click();
  await expect(page).toHaveURL(/\/lab\/philosophers$/);

  await expect(page.getByTestId('ph-answer')).toHaveText("Deadlock after step 5: P1, P2, P3, P4, P5 each hold one fork and wait for the next one's, a cycle P1 → P2 → P3 → P4 → P5 → P1. 0 meals eaten before it.");
  await expect(page.getByTestId('ph-order')).toHaveText('First → second fork: P1 F1→F2, P2 F2→F3, P3 F3→F4, P4 F4→F5, P5 F5→F1.');
  await expect(page.getByTestId('lab-note')).toHaveText('1. P1 picks up F1, its left fork.');
  for (let i = 0; i < 5; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('6. P1 wants F2, but P2 holds it, so P1 waits, still holding F1.');
  await expect(page.getByTestId('ph-table')).toContainText('F1:P1 F2:P2 F3:P3 F4:P4 F5:P5');
  await both(page, '/lab/philosophers deadlock', findings);

  await page.getByTestId('ph-example-1').click();
  await expect(page.getByTestId('ph-answer')).toHaveText('No deadlock in these 11 steps; 3 meals eaten (P1 0, P2 1, P3 1, P4 1, P5 0).');
  await expect(page.getByTestId('ph-order')).toContainText('P5 F1→F5');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('5. P5 wants F1, but P1 holds it, so P5 waits.');

  await page.getByTestId('ph-example-3').click();
  await expect(page.getByTestId('ph-answer')).toHaveText('No deadlock in these 8 steps; 1 meal eaten (P1 0, P2 0, P3 0, P4 1, P5 0).');
  for (let i = 0; i < 4; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('5. P5 asks for a seat, but 4 philosophers already hold forks, so the waiter says wait.');
  await both(page, '/lab/philosophers waiter', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ph-steps').fill('P1 P9');
  await expect(page.getByTestId('ph-error')).toHaveText('"P9" is not one of the philosophers P1 to P5. Showing the last answer that worked.');
  await expect(page.getByTestId('ph-answer')).toContainText('No deadlock in these 8 steps');
  await page.getByTestId('ph-strategy-naive').click();
  await page.getByTestId('ph-n').fill('3');
  await page.getByTestId('ph-steps').fill('P1 P1 P1');
  await expect(page.getByTestId('ph-error')).toHaveCount(0);
  await expect(page.getByTestId('ph-answer')).toHaveText('No deadlock in these 3 steps; 1 meal eaten (P1 1, P2 0, P3 0).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=philosophers&seed=7');
  const set = practiceSet(7, 5, ['philosophers']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Dining philosophers');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
