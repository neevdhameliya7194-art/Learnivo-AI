import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The sequence detector lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Sequence detector lab: Mealy and Moore machines, overlap, clocking, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('mealy detect');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 281');
  await page.getByTestId('lab-moore').click();
  await expect(page).toHaveURL(/\/lab\/seqdet$/);

  await expect(page.getByTestId('sd-answer')).toHaveText('Detecting 1011 (overlapping): Mealy needs 4 states and Moore 5; the input has 2 matches, ending at clocks 4, 7.');
  await expect(page.getByTestId('sd-line').nth(1)).toHaveText('Mealy: 4 states (S0–S3). The transition that completes 1011 outputs 1 and goes to S1 (1 is both a prefix and a suffix of 1011, so it can start the next match).');
  await expect(page.getByTestId('sd-mealy')).toContainText('S1/1');
  await expect(page.getByTestId('sd-trace')).toContainText('S3→S1');
  await both(page, '/lab/seqdet mealy', findings);
  await page.getByTestId('sd-draw-moore').click();
  await both(page, '/lab/seqdet moore', findings);

  await page.getByTestId('sd-overlap-no').click();
  await expect(page.getByTestId('sd-answer')).toHaveText('Detecting 1011 (non-overlapping): Mealy needs 4 states and Moore 5; the input has 1 match, ending at clock 4.');
  await page.getByTestId('sd-example-2').click();
  await expect(page.getByTestId('sd-answer')).toHaveText('Detecting 110 (overlapping): Mealy needs 3 states and Moore 4; the input has 3 matches, ending at clocks 3, 6, 9.');

  // Mistakes keep the last answer.
  await page.getByTestId('sd-pattern').fill('12');
  await expect(page.getByTestId('sd-error')).toContainText('Type the pattern in 0s and 1s, such as 1011.');
  await expect(page.getByTestId('sd-answer')).toContainText('Detecting 110');
  await page.getByTestId('sd-pattern').fill('11');
  await expect(page.getByTestId('sd-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=seqdet&seed=7');
  const set = practiceSet(7, 5, ['seqdet']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Sequence detector');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
