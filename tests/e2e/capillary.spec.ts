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

test('Capillary rise lab: tube, mercury, plates, a rod, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('capillary');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 586');
  await page.getByTestId('lab-capillary').click();
  await expect(page).toHaveURL(/\/lab\/capillary$/);

  await expect(page.getByTestId('cp-answer')).toHaveText('In a tube of 1 mm bore the liquid rises by 29.74 mm.');
  await expect(page.getByTestId('cp-line').nth(2)).toHaveText('h = 4 × 0.0728 × 1 ÷ (998 × 9.81 × 0.001) = 0.02974 m, or 29.74 mm.');
  await both(page, '/lab/capillary water', findings);
  await page.getByTestId('cp-example-1').click();
  await expect(page.getByTestId('cp-answer')).toHaveText('In a tube of 4 mm bore the liquid sinks by 2.951 mm.');
  await both(page, '/lab/capillary mercury', findings);
  await page.getByTestId('cp-example-2').click();
  await expect(page.getByTestId('cp-answer')).toHaveText('In a gap of 0.5 mm between plates the liquid rises by 29.74 mm.');
  await page.getByTestId('cp-example-3').click();
  await expect(page.getByTestId('cp-answer')).toHaveText('In a ring of 0.5 mm between tube and rod the liquid rises by 29.74 mm.');
  await both(page, '/lab/capillary rod', findings);
  await page.getByTestId('cp-example-4').click();
  await expect(page.getByTestId('cp-line').nth(4)).toHaveText('The bore is larger than √(σ/ρg) = 2.727 mm. The surface is then flat in the middle, and the formula gives only a rough value.');
  await page.getByTestId('cp-example-0').click();
  await page.getByTestId('cp-angle').fill('90');
  await expect(page.getByTestId('cp-answer')).toHaveText('In a tube of 1 mm bore the liquid neither rises nor sinks, because it meets the wall at 90°.');

  // Mistakes keep the last answer.
  await page.getByTestId('cp-angle').fill('190');
  await expect(page.getByTestId('cp-error')).toHaveText('The contact angle must be 0 to 180°. Showing the last answer that worked.');
  await expect(page.getByTestId('cp-answer')).toHaveText('In a tube of 1 mm bore the liquid neither rises nor sinks, because it meets the wall at 90°.');
  await page.getByTestId('cp-angle').fill('0');
  await expect(page.getByTestId('cp-error')).toHaveCount(0);
  await expect(page.getByTestId('cp-answer')).toHaveText('In a tube of 1 mm bore the liquid rises by 29.74 mm.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=capillary&seed=7');
  const set = practiceSet(7, 5, ['capillary']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Capillary rise');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
