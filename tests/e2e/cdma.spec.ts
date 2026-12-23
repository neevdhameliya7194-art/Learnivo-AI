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

test('CDMA lab: Walsh codes, a silent station, clashing codes, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('cdma chip');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 566');
  await page.getByTestId('lab-cdma').click();
  await expect(page).toHaveURL(/\/lab\/cdma$/);

  await expect(page.getByTestId('cdm-answer')).toHaveText('Every bit comes back correctly from the added-up signal.');
  await expect(page.getByTestId('cdm-signal')).toHaveText('S = (+1 −1 +3 +1)');
  await expect(page.getByTestId('cdm-decoded').nth(2)).toHaveText('C: S·C = −4, ÷ 4 = −1 → 0');
  await expect(page.getByTestId('cdm-decoded').nth(3)).toHaveText('D: S·D = 0, ÷ 4 = 0 → silent');
  await page.getByTestId('cdm-slot-2').click();
  await expect(page.getByTestId('cdm-signal')).toHaveText('S = (+2 +2 −2 +2)');
  await both(page, '/lab/cdma walsh', findings);

  await page.getByTestId('cdm-example-1').click();
  await expect(page.getByTestId('cdm-signal')).toHaveText('S = (−1 −3 +1 −1 +1 −1 +3 +1)');
  await page.getByTestId('cdm-example-2').click();
  await page.getByTestId('cdm-slot-0').click();
  await expect(page.getByTestId('cdm-answer')).toHaveText('2 of 6 readings are wrong.');
  await expect(page.getByTestId('cdm-line').first()).toHaveText('Not orthogonal: A·B = 0.5, B·C = 0.5. These stations leak into each other.');
  await expect(page.getByTestId('cdm-decoded').first()).toHaveText('A: S·A = 2, ÷ 4 = 0.5 → silent (wrong: sent 1)');
  await both(page, '/lab/cdma clash', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('cdm-text').fill('A ++ 1\nB +++ 1');
  await expect(page.getByTestId('cdm-error')).toHaveText('B has 3 chips but A has 2. All codes must be the same length. Showing the last answer that worked.');
  await expect(page.getByTestId('cdm-answer')).toHaveText('2 of 6 readings are wrong.');
  await page.getByTestId('cdm-text').fill('A ++ 1\nB +- 0');
  await expect(page.getByTestId('cdm-error')).toHaveCount(0);
  await expect(page.getByTestId('cdm-signal')).toHaveText('S = (0 +2)');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=cdma&seed=7');
  const set = practiceSet(7, 5, ['cdma']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('CDMA');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
