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

test('Pick’s theorem lab: counting, shoelace check, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('lattice polygon');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 831');
  await page.getByTestId('lab-pick’s').click();
  await expect(page).toHaveURL(/\/lab\/pickarea$/);

  await expect(page.getByTestId('pk-answer')).toHaveText('Area = 12 + 8 ÷ 2 − 1 = 15 squares.');
  await expect(page.getByTestId('pk-border')).toHaveText('Dots on the edge: an edge passes gcd(|Δx|, |Δy|) dots, so B = 6 + 1 + 1 = 8.');
  await expect(page.getByTestId('pk-shoelace')).toHaveText('Shoelace rule: the last column adds up to 30. Half of its size is 15, the same area.');
  await both(page, '/lab/pickarea triangle', findings);
  await page.getByTestId('pk-example-1').click();
  await expect(page.getByTestId('pk-answer')).toHaveText('Area = 24 + 26 ÷ 2 − 1 = 36 squares.');
  await both(page, '/lab/pickarea arrow', findings);
  await page.getByTestId('pk-example-2').click();
  await expect(page.getByTestId('pk-answer')).toHaveText('Area = 0 + 3 ÷ 2 − 1 = 0.5 squares.');
  await page.getByTestId('pk-example-3').click();
  await expect(page.getByTestId('pk-answer')).toHaveText('Area = 17 + 8 ÷ 2 − 1 = 20 squares.');
  await both(page, '/lab/pickarea star', findings);
  // Mistakes keep the last answer.
  await page.getByTestId('pk-text').fill('0,0 4,4 4,0 0,4');
  await expect(page.getByTestId('pk-error')).toHaveText('Two edges cross or touch. List the corners in order round the shape. Showing the last answer that worked.');
  await expect(page.getByTestId('pk-answer')).toContainText('20 squares');
  await page.getByTestId('pk-text').fill('0,0 4,0 4,3 0,3');
  await expect(page.getByTestId('pk-error')).toHaveCount(0);
  await expect(page.getByTestId('pk-answer')).toHaveText('Area = 6 + 14 ÷ 2 − 1 = 12 squares.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=pickarea&seed=7');
  const set = practiceSet(7, 5, ['pickarea']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Pick’s theorem');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
