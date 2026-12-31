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

test('Autotransformer lab: currents, copper, step up, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('autotransformer');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 790');
  await page.getByTestId('lab-autotransformer').click();
  await expect(page).toHaveURL(/\/lab\/autoxfmr$/);

  await expect(page.getByTestId('ax-answer')).toHaveText('The autotransformer needs 20% of the copper of a two-winding transformer: 80% is saved. The shared part of the winding carries 10 A, and the 200 V side 50 A.');
  await expect(page.getByTestId('ax-shared')).toHaveText('2. The shared part carries the difference: 50 − 40 = 10 A.');
  await expect(page.getByTestId('ax-balance')).toHaveText('3. Check: the ampere-turns balance. 100 × 40 = 4000 and 400 × 10 = 4000.');
  await both(page, '/lab/autoxfmr close voltages', findings);
  await page.getByTestId('ax-example-1').click();
  await expect(page.getByTestId('ax-answer')).toContainText('carries 5 A, and the 220 V side 25 A.');
  await both(page, '/lab/autoxfmr step up', findings);
  await page.getByTestId('ax-example-2').click();
  await expect(page.getByTestId('ax-answer')).toContainText('needs 96% of the copper');
  await expect(page.getByTestId('ax-copper')).toHaveText('4. Copper against two windings: 1 − 440 ÷ 11000 = 0.96.');
  await both(page, '/lab/autoxfmr far apart', findings);
  // Mistakes keep the last answer.
  await page.getByTestId('ax-v2').fill('11000');
  await expect(page.getByTestId('ax-error')).toHaveText('The two voltages are equal, so no transformer is needed. Showing the last answer that worked.');
  await expect(page.getByTestId('ax-answer')).toContainText('needs 96% of the copper');
  await page.getByTestId('ax-v2').fill('5500');
  await expect(page.getByTestId('ax-error')).toHaveCount(0);
  await expect(page.getByTestId('ax-answer')).toContainText('needs 50% of the copper');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=autoxfmr&seed=7');
  const set = practiceSet(7, 5, ['autoxfmr']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Autotransformers');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
