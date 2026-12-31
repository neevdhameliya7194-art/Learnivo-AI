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

test('Beam search lab: openings, greedy choice, length rule, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('openings likeliest');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 806');
  await page.getByTestId('lab-beam').click();
  await expect(page).toHaveURL(/\/lab\/beamsrch$/);

  await expect(page.getByTestId('bms-answer')).toHaveText('The beam finds “a bird”, with chance 0.38. No sentence scores higher.');
  await expect(page.getByTestId('bms-greedy')).toHaveText('Always taking the likeliest next word gives “the cat” (0.24). The beam looked at 9 openings.');
  await expect(page.getByTestId('lab-note')).toHaveText('Keep “the” (0.6), “a” (0.4).');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Keep “a bird” (0.38), “the cat” (0.24). Drop the other 3.');
  await expect(page.getByTestId('bms-tried')).toContainText('a bird');
  await page.getByTestId('lab-next').click();
  await both(page, '/lab/beamsrch two openings', findings);
  await page.getByTestId('bms-example-1').click();
  await expect(page.getByTestId('bms-answer')).toHaveText('The beam finds “the cat”, with chance 0.24. It misses the best one, “a bird”, with chance 0.38.');
  await page.getByTestId('bms-example-2').click();
  await expect(page.getByTestId('bms-answer')).toHaveText('The beam finds “rain”, with chance 0.28. No sentence scores higher.');
  await page.getByTestId('bms-power').fill('1');
  await expect(page.getByTestId('bms-answer')).toHaveText('The beam finds “it will rain”, with chance 0.1323. No sentence scores higher.');
  // Mistakes keep the last answer.
  await page.getByTestId('bms-width').fill('9');
  await expect(page.getByTestId('bms-error')).toHaveText('The beam keeps 1 to 5 openings (a whole number). Showing the last answer that worked.');
  await expect(page.getByTestId('bms-answer')).toContainText('“it will rain”');
  await page.getByTestId('bms-width').fill('5');
  await expect(page.getByTestId('bms-error')).toHaveCount(0);
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await both(page, '/lab/beamsrch five openings', findings);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=beamsrch&seed=7');
  const set = practiceSet(7, 5, ['beamsrch']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Beam search');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
