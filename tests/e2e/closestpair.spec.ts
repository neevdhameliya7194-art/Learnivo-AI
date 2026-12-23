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

test('Closest pair lab: halves, the strip, distances saved, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('brute strip nearest');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 649');
  await page.getByTestId('lab-closest').click();
  await expect(page).toHaveURL(/\/lab\/closestpair$/);

  await expect(page.getByTestId('cp-answer')).toHaveText('The closest points are P5 (8.6, 4) and P6 (9.4, 4.6), 1 apart. 18 distances were worked out; comparing every pair needs 45.');
  await expect(page.getByTestId('lab-note')).toHaveText('P1, P2: a small group, so compare directly. P1P2 = 6.325. Closest here: P1 and P2.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Join at x = 5: left 6.325, right 3.736, so d = 3.736. Nearer than d to the line: P5, P3, P2, P4. Compared: P5P3 = 3.736, P3P2 = 3.606, P2P4 = 4.123. Better: P3 and P2, d = 3.606.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toContainText('Better: P5 and P6, d = 1.');
  await expect(page.getByTestId('cp-table')).toContainText('10 (join)');
  await both(page, '/lab/closestpair across the line', findings);

  await page.getByTestId('cp-example-2').click();
  await expect(page.getByTestId('cp-answer')).toHaveText('The closest points are P3 (5, 9) and P5 (5, 11), 2 apart. 6 distances were worked out; comparing every pair needs 21.');
  await page.getByTestId('cp-example-3').click();
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/closestpair 16 points', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('cp-example-1').click();
  await expect(page.getByTestId('cp-answer')).toContainText('P1 (2, 3) and P6 (3, 4), 1.414 apart');
  await page.getByTestId('cp-points').fill('1,2; 3');
  await expect(page.getByTestId('cp-error')).toHaveText('"3" is not a point. Write x,y and put ; between points. Showing the last answer that worked.');
  await expect(page.getByTestId('cp-answer')).toContainText('1.414 apart');
  await page.getByTestId('cp-points').fill('0,0; 3,4');
  await expect(page.getByTestId('cp-error')).toHaveCount(0);
  await expect(page.getByTestId('cp-answer')).toHaveText('The closest points are P1 (0, 0) and P2 (3, 4), 5 apart. 1 distance was worked out; comparing every pair needs 1.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=closestpair&seed=7');
  const set = practiceSet(7, 5, ['closestpair']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Closest pair of points');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
