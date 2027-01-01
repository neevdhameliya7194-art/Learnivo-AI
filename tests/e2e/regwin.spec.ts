import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Register window lab: calls, spills, fills, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('SPARC');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 830');
  await page.getByTestId('lab-overlapping').click();
  await expect(page).toHaveURL(/\/lab\/regwin$/);

  await expect(page.getByTestId('rw-answer')).toHaveText('2 spills and 2 fills: 64 registers go to or from memory, against 128 when every call saves 16.');
  await expect(page.getByTestId('rw-registers')).toHaveText('4 windows need 8 + 16 × 4 = 72 registers. A program sees 32 of them at a time.');
  await expect(page.getByTestId('lab-note')).toHaveText('main runs in window 0.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Call: no window is free. The ins and locals of depth 1 (window 0) go to memory, then depth 4 runs in window 3.');
  await expect(page.getByTestId('rw-memory')).toHaveText('In memory: depth 1.');
  await both(page, '/lab/regwin spill', findings);
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Return: depth 1 is in memory. Its 16 registers are read back into window 0.');
  await expect(page.getByTestId('rw-memory')).toHaveText('In memory: nothing.');
  await page.getByTestId('rw-example-1').click();
  await expect(page.getByTestId('rw-answer')).toHaveText('0 spills and 0 fills: 0 registers go to or from memory, against 160 when every call saves 16.');
  await both(page, '/lab/regwin up and down', findings);
  await page.getByTestId('rw-example-2').click();
  await expect(page.getByTestId('rw-answer')).toContainText('1 spill and 1 fill: 32 registers');
  await both(page, '/lab/regwin three windows', findings);
  // Mistakes keep the last answer.
  await page.getByTestId('rw-trace').fill('C R R');
  await expect(page.getByTestId('rw-error')).toHaveText('Step 3 returns from main. There is no call left to return from. Showing the last answer that worked.');
  await expect(page.getByTestId('rw-answer')).toContainText('1 spill and 1 fill');
  await page.getByTestId('rw-trace').fill('C R');
  await expect(page.getByTestId('rw-error')).toHaveCount(0);
  await expect(page.getByTestId('rw-answer')).toContainText('0 spills and 0 fills');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=regwin&seed=7');
  const set = practiceSet(7, 5, ['regwin']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Register windows');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
