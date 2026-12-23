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

test('SSA lab: dominators, phi functions, new names, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('single assignment');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 588');
  await page.getByTestId('lab-ssa').click();
  await expect(page).toHaveURL(/\/lab\/ssaform$/);

  await expect(page.getByTestId('ss-answer')).toHaveText('2 φ functions: i and s in B.');
  await expect(page.getByTestId('ss-graph')).toHaveAttribute('aria-label', /Block B: i2 = φ\(i1, i3\); s2 = φ\(s1, s3\); if i2 < n0\. Next: C D\./);
  await expect(page.getByTestId('lab-note')).toHaveText('Dominators. A block dominates another when every way to it passes through. The closest one: B has A, C has B, D has B.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('φ for i. i is set in A, C. Different values can meet in B, and i is still needed there, so that block gets a φ.');
  await both(page, '/lab/ssaform loop', findings);
  await page.getByTestId('ss-before').click();
  await expect(page.getByTestId('ss-graph')).toHaveAttribute('aria-label', /Block B: if i < n\. Next: C D\./);
  await page.getByTestId('ss-after').click();

  await page.getByTestId('ss-example-1').click();
  await expect(page.getByTestId('ss-answer')).toHaveText('1 φ function: x in D.');
  await page.getByTestId('ss-example-2').click();
  await expect(page.getByTestId('ss-answer')).toHaveText('3 φ functions: i and m in B; m in E.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('New names. Every value gets its own number: i has 3, m has 4.');
  await both(page, '/lab/ssaform nested', findings);
  await page.getByTestId('ss-example-3').click();
  await expect(page.getByTestId('ss-answer')).toHaveText('No φ functions are needed: no two values of a variable meet where it is read.');

  // Mistakes keep the last answer.
  await page.getByTestId('ss-text').fill('A: x = 1 -> B\nB: x = 2 -> A');
  await expect(page.getByTestId('ss-error')).toHaveText('Nothing may go back to the first block, A. Put an empty block before it. Showing the last answer that worked.');
  await expect(page.getByTestId('ss-answer')).toContainText('No φ functions are needed');
  await page.getByTestId('ss-text').fill('A: x = 1 -> B\nB: x = x + 1 -> B C\nC: print x');
  await expect(page.getByTestId('ss-error')).toHaveCount(0);
  await expect(page.getByTestId('ss-answer')).toHaveText('1 φ function: x in B.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=ssaform&seed=7');
  const set = practiceSet(7, 5, ['ssaform']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('SSA form');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
