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

test('Time-division multiplexing lab: frames, link rate, statistical slots, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('tdm');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 822');
  await page.getByTestId('lab-time-division').click();
  await expect(page).toHaveURL(/\/lab\/tdm$/);

  await expect(page.getByTestId('td-answer')).toHaveText('The link must run at 4 kbps: 1000 frames a second of 4 bits. 13 of the 24 slots travel empty.');
  await expect(page.getByTestId('td-step-4')).toHaveText('4. One bit lasts 250 µs on the link, and one slot 250 µs.');
  await expect(page.getByTestId('td-stat-2')).toContainText('6 kbps, more than the synchronous link.');
  await both(page, '/lab/tdm four modems', findings);

  await page.getByTestId('td-example-1').click();
  await expect(page.getByTestId('td-answer')).toHaveText('The link must run at 8.25 kbps: 250 frames a second of 33 bits. 14 of the 24 slots travel empty.');
  await expect(page.getByTestId('td-step-2')).toHaveText('2. Frame = 4 × 8 + 1 = 33 bits, of which 3.03% is framing.');
  await expect(page.getByTestId('td-stat-2')).toHaveText('Link rate = 250 × 21 = 5.25 kbps, less than the synchronous link. The price is a wait of up to 1 frame, with up to 2 units stored.');
  await both(page, '/lab/tdm characters', findings);
  await page.getByTestId('td-example-2').click();
  await expect(page.getByTestId('td-answer')).toHaveText('The link must run at 264 kbps: 8000 frames a second of 33 bits. No slot is wasted.');
  await both(page, '/lab/tdm everyone busy', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('td-pattern').fill('101\n11');
  await expect(page.getByTestId('td-error')).toHaveText('Every source needs the same number of 0s and 1s. Showing the last answer that worked.');
  await expect(page.getByTestId('td-answer')).toContainText('264 kbps');
  await page.getByTestId('td-pattern').fill('101\n110');
  await expect(page.getByTestId('td-error')).toHaveCount(0);
  await expect(page.getByTestId('td-answer')).toContainText('136 kbps');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=tdm&seed=7');
  const set = practiceSet(7, 5, ['tdm']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Time-division multiplexing');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
