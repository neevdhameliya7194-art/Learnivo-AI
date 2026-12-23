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

test('Hardy Cross lab: loops, corrections, exponent, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('water splits');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 647');
  await page.getByTestId('lab-water').click();
  await expect(page).toHaveURL(/\/lab\/hardycross$/);

  await expect(page.getByTestId('hc-answer')).toHaveText('The flows settle after 2 rounds of corrections. The largest is 53.59, from A to B.');
  await expect(page.getByTestId('lab-note')).toHaveText('Assumed flows. Loop ABCD: Σh = 4400, ΔQ = −(4400) ÷ 680 = −6.471.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('hc-table')).toContainText('53.53');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toContainText('Small enough: stop.');
  await both(page, '/lab/hardycross one loop', findings);
  await page.getByTestId('hc-example-1').click();
  await expect(page.getByTestId('hc-answer')).toHaveText('The flows settle after 6 rounds of corrections. The largest is 57.79, from A to B.');
  await expect(page.getByTestId('lab-note')).toHaveText('Assumed flows. Loop ABEF: Σh = 900, ΔQ = −(900) ÷ 440 = −2.045. Loop BCDE: Σh = −75, ΔQ = −(−75) ÷ 290 = 0.2586.');
  await both(page, '/lab/hardycross two loops', findings);
  await page.getByTestId('hc-n185').click();
  await expect(page.getByTestId('hc-answer')).toContainText('The largest is 58.08, from A to B.');

  // Mistakes keep the last answer.
  await page.getByTestId('hc-pipes').fill('AB 1 50, BC 1 50, CD 1 50');
  await expect(page.getByTestId('hc-error')).toHaveText('There is no loop, so the assumed flows are the only possible ones. Showing the last answer that worked.');
  await expect(page.getByTestId('hc-answer')).toContainText('58.08');
  await page.getByTestId('hc-pipes').fill('AB 1 50, AC 1 50, BC 1 0');
  await expect(page.getByTestId('hc-error')).toHaveCount(0);
  await expect(page.getByTestId('hc-answer')).toHaveText('The assumed flows are already right. The largest is 50, from A to B.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=hardycross&seed=7');
  const set = practiceSet(7, 5, ['hardycross']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Hardy Cross method');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
