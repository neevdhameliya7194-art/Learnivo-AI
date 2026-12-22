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

test('Vector processor lab: convoys, chaining, memory units, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('convoys');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 524');
  await page.getByTestId('lab-vector').click();
  await expect(page).toHaveURL(/\/lab\/vectorproc$/);

  await expect(page.getByTestId('vp-answer')).toHaveText('3 convoys. 200 elements take 856 cycles, 4.28 for each element.');
  await expect(page.getByTestId('vp-line').last()).toHaveText('T = 4 × (15 + 49) + 200 × 3 = 856 cycles, or 4.28 an element.');
  await both(page, '/lab/vectorproc daxpy', findings);

  await page.getByTestId('vp-example-1').click();
  await expect(page.getByTestId('vp-answer')).toContainText('4 convoys.');
  await expect(page.getByTestId('vp-line').nth(1)).toContainText('It starts here because it needs V1, and there is no chaining.');
  await page.getByTestId('vp-example-2').click();
  await expect(page.getByTestId('vp-answer')).toHaveText('1 convoy. 200 elements take 408 cycles, 2.04 for each element.');
  await page.getByTestId('vp-example-3').click();
  await both(page, '/lab/vectorproc sum and product', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('vp-code').fill('ADDVV V1, V2');
  await expect(page.getByTestId('vp-error')).toHaveText('Line 1: ADDVV needs 3 operands, like ADDVV V3, V1, V2. Showing the last answer that worked.');
  await expect(page.getByTestId('vp-answer')).toContainText('4 convoys.');
  await page.getByTestId('vp-code').fill('ADDVV V1, V2, V3');
  await expect(page.getByTestId('vp-error')).toHaveCount(0);
  await expect(page.getByTestId('vp-answer')).toContainText('1 convoy.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=vectorproc&seed=7');
  const set = practiceSet(7, 5, ['vectorproc']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Vector convoys and chimes');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
