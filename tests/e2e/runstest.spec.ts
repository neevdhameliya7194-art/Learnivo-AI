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

test('Runs test lab: symbols, numbers, levels, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('wolfowitz');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 588');
  await page.getByTestId('lab-wald–wolfowitz').click();
  await expect(page).toHaveURL(/\/lab\/runstest$/);

  await expect(page.getByTestId('wr-answer')).toHaveText('13 runs, 10.9 expected (p = 0.4539): at 5% there is no evidence against a random order.');
  await expect(page.getByTestId('wr-line').nth(3)).toHaveText('z = (13 − 10.9) ÷ 2.153 = 0.9752, which gives p = 0.3295 from the normal curve.');
  await both(page, '/lab/runstest coin', findings);
  await page.getByTestId('wr-example-1').click();
  await expect(page.getByTestId('wr-answer')).toHaveText('5 runs, 10.92 expected (p = 0.0068): too few runs at 5%. Equal values stick together, so the order is not random.');
  await both(page, '/lab/runstest clumps', findings);
  await page.getByTestId('wr-example-2').click();
  await expect(page.getByTestId('wr-answer')).toHaveText('18 runs, 11 expected (p = 0.002): too many runs at 5%. The values swap too regularly, so the order is not random.');
  await page.getByTestId('wr-example-3').click();
  await expect(page.getByTestId('wr-line').nth(0)).toHaveText('Median 20.35: A stands for above it and B for below.');
  await expect(page.getByTestId('wr-answer')).toContainText('2 runs, 7 expected (p = 0.0043)');
  await both(page, '/lab/runstest numbers', findings);
  await page.getByTestId('wr-example-1').click();
  await page.getByTestId('wr-alpha-1').click();
  await expect(page.getByTestId('wr-answer')).toContainText('too few runs at 1%');

  // Mistakes keep the last answer.
  await page.getByTestId('wr-text').fill('HTX');
  await expect(page.getByTestId('wr-error')).toHaveText('The sequence must have exactly two different symbols. This one has 3. Showing the last answer that worked.');
  await expect(page.getByTestId('wr-answer')).toContainText('5 runs, 10.92 expected');
  await page.getByTestId('wr-text').fill('hh tt hh tt');
  await expect(page.getByTestId('wr-error')).toHaveCount(0);
  await expect(page.getByTestId('wr-answer')).toHaveText('4 runs, 5 expected (p = 0.7429): at 1% there is no evidence against a random order.');
  await expect(page.getByTestId('wr-line').last()).toHaveText('With so few values no number of runs is rare enough to reject at 1%.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=runstest&seed=7');
  const set = practiceSet(7, 5, ['runstest']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Runs test for randomness');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
