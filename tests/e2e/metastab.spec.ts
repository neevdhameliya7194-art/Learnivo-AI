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

test('Synchroniser lab: MTBF by stages, target, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('metastability');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 543');
  await page.getByTestId('lab-synchronisers').click();
  await expect(page).toHaveURL(/\/lab\/metastab$/);

  await expect(page.getByTestId('ms-answer')).toHaveText('With 2 flip-flops, a metastable value gets through about once every 1.11 × 10⁷ years. That meets the wanted 100 years.');
  await expect(page.getByTestId('ms-line').first()).toHaveText('Clock period = 1/100 MHz = 10000 ps. Each extra flip-flop gives 10000 − 1000 = 9000 ps to settle.');
  await expect(page.getByTestId('ms-line').last()).toHaveText('To reach 100 years, 2 flip-flops are enough.');
  await both(page, '/lab/metastab two', findings);

  await page.getByTestId('ms-example-1').click();
  await expect(page.getByTestId('ms-answer')).toHaveText('With 2 flip-flops, a metastable value gets through about once every 131 days. That misses the target: use 3.');
  await page.getByTestId('ms-stages-3').click();
  await expect(page.getByTestId('ms-answer')).toHaveText('With 3 flip-flops, a metastable value gets through about once every 2.03 × 10¹³ years. That meets the wanted 1000 years.');
  await both(page, '/lab/metastab fast', findings);
  await page.getByTestId('ms-example-2').click();
  await expect(page.getByTestId('ms-answer')).toHaveText('With 1 flip-flop, a metastable value gets through about once every 10 microseconds. That misses the target: use 2.');

  // Mistakes keep the last answer.
  await page.getByTestId('ms-setup').fill('10000');
  await expect(page.getByTestId('ms-error')).toHaveText('The setup time must be from 0 to less than one clock period, 10000 ps. Showing the last answer that worked.');
  await expect(page.getByTestId('ms-answer')).toContainText('10 microseconds');
  await page.getByTestId('ms-setup').fill('0');
  await expect(page.getByTestId('ms-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=metastab&seed=7');
  const set = practiceSet(7, 5, ['metastab']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Synchroniser MTBF');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
