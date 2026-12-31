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

test('Reinforced concrete beam lab: capacity, limits, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('under-reinforced');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 806');
  await page.getByTestId('lab-reinforced').click();
  await expect(page).toHaveURL(/\/lab\/rcbeam$/);

  await expect(page.getByTestId('rcb-answer')).toHaveText('The beam can carry 85.97 kN·m, which is enough for 80 kN·m. The steel yields first, so the beam warns before it fails.');
  await expect(page.getByTestId('rcb-steel')).toHaveText('Steel: 3 × π × 16² ÷ 4 = 603.2 mm².');
  await expect(page.getByTestId('rcb-axis')).toHaveText('Neutral axis: 0.87 × 415 × 603.2 ÷ (0.36 × 20 × 230) = 131.5 mm below the top.');
  await expect(page.getByTestId('rcb-wanted')).toHaveText('For 80 kN·m it needs 555.1 mm² of steel. You have 603.2 mm².');
  await both(page, '/lab/rcbeam room beam', findings);
  await page.getByTestId('rcb-example-1').click();
  await expect(page.getByTestId('rcb-answer')).toHaveText('The beam can carry 128.3 kN·m, which is enough for 120 kN·m. There is more steel than the code lets it use: the concrete would crush before the steel yields.');
  await expect(page.getByTestId('rcb-limit')).toContainText('The axis would be lower than this, so the limit is used.');
  await page.getByTestId('rcb-example-3').click();
  await expect(page.getByTestId('rcb-answer')).toContainText('There is less steel than the code allows');
  await expect(page.getByTestId('rcb-least')).toHaveText('Smallest amount: 0.85 × 300 × 600 ÷ 500 = 306 mm². This beam has less.');
  // Mistakes keep the last answer.
  await page.getByTestId('rcb-fy').fill('400');
  await expect(page.getByTestId('rcb-error')).toHaveText('The steel grade is 250, 415 or 500 N/mm². Showing the last answer that worked.');
  await expect(page.getByTestId('rcb-answer')).toContainText('57.53 kN·m');
  await page.getByTestId('rcb-fy').fill('500');
  await expect(page.getByTestId('rcb-error')).toHaveCount(0);
  await page.getByTestId('rcb-need').fill('500');
  await expect(page.getByTestId('rcb-wanted')).toContainText('For 500 kN·m this section is too small');
  await both(page, '/lab/rcbeam too little steel', findings);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=rcbeam&seed=7');
  const set = practiceSet(7, 5, ['rcbeam']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Reinforced concrete beams');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
