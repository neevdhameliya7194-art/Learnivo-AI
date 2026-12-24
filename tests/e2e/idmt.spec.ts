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

test('Relay grading lab: three curves, backup setting, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('idmt');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 706');
  await page.getByTestId('lab-overcurrent').click();
  await expect(page).toHaveURL(/\/lab\/idmt$/);

  await expect(page.getByTestId('id-answer')).toHaveText('R1 trips after 0.2971 s. Set R2 to TMS 0.17: it waits 0.7276 s, which is 0.4305 s longer.');
  await expect(page.getByTestId('id-working').nth(1)).toHaveText('t1 = 0.1 × 0.14 ÷ (10^0.02 − 1) = 0.2971 s.');
  await expect(page.getByTestId('id-working').last()).toHaveText('TMS2 = 0.6971 ÷ 4.28 = 0.1629, rounded up to 0.17.');
  await both(page, '/lab/idmt standard', findings);

  await page.getByTestId('id-example-1').click();
  await expect(page.getByTestId('id-answer')).toContainText('Set R2 to TMS 0.21');
  await page.getByTestId('id-example-2').click();
  await expect(page.getByTestId('id-answer')).toHaveText('R1 trips after 0.404 s. Set R2 to TMS 0.22: it waits 0.7333 s, which is 0.3293 s longer.');
  await both(page, '/lab/idmt extremely inverse', findings);
  await page.getByTestId('id-example-3').click();
  await expect(page.getByTestId('id-answer')).toContainText('R2 would need TMS 1.5, but the dial ends at 1');
  await both(page, '/lab/idmt dial too short', findings);
  await page.getByTestId('id-curve-si').click();
  await page.getByTestId('id-fault').fill('5000');
  await expect(page.getByTestId('id-flat')).toContainText('PSM 25 is above 20.');

  // Mistakes keep the last answer.
  await page.getByTestId('id-example-0').click();
  await page.getByTestId('id-ct2').fill('100');
  await expect(page.getByTestId('id-error')).toHaveText('R2 would start at 100 A, before R1 at 200 A. The backup must not start first. Showing the last answer that worked.');
  await expect(page.getByTestId('id-answer')).toContainText('TMS 0.17');
  await page.getByTestId('id-ct2').fill('500');
  await expect(page.getByTestId('id-error')).toHaveCount(0);
  await expect(page.getByTestId('id-answer')).toContainText('Set R2 to TMS 0.14');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=idmt&seed=7');
  const set = practiceSet(7, 5, ['idmt']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('IDMT overcurrent relays');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
