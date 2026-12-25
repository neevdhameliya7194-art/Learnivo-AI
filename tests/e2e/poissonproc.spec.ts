import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Poisson process lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Poisson process lab: counts, gaps, Erlang waits, thinning, sample paths, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('thinning');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 713');
  await page.getByTestId('lab-poisson').click();
  await expect(page).toHaveURL(/\/lab\/poissonproc$/);

  await expect(page.getByTestId('pp-answer')).toHaveText('N(2) ~ Poisson(λt = 4): P(N = 3) = 0.1954 and P(N ≤ 3) = 0.4335; the 3rd event comes by t with probability 0.7619 (mean wait 1.5).');
  await expect(page.getByTestId('pp-sample')).toHaveText('Seed 7: 6 events in [0, 2], against a mean of 4.');
  await expect(page.getByTestId('pp-table')).toContainText('0.01832');
  await both(page, '/lab/poissonproc calls', findings);

  await page.getByTestId('pp-example-1').click();
  await expect(page.getByTestId('pp-answer')).toHaveText('N(5) ~ Poisson(λt = 1): P(N = 0) = 0.3679 and P(N ≤ 0) = 0.3679; k = 0 needs no event.');
  await expect(page.getByTestId('pp-sample')).toHaveText('Seed 11: 1 event in [0, 5], against a mean of 1.');
  await page.getByTestId('pp-example-2').click();
  await expect(page.getByTestId('pp-answer')).toHaveText('N(1) ~ Poisson(λt = 6): P(N = 2) = 0.04462 and P(N ≤ 2) = 0.06197; the 2nd event comes by t with probability 0.9826 (mean wait 0.3333).');
  await expect(page.getByTestId('pp-table')).toContainText('1.5; 0.251');
  await page.getByTestId('pp-example-3').click();
  await expect(page.getByTestId('pp-answer')).toHaveText('N(1) ~ Poisson(λt = 30): P(N = 40) = 0.01394 and P(N ≤ 40) = 0.9677; the 40th event comes by t with probability 0.04625 (mean wait 1.333).');
  await expect(page.getByTestId('pp-table')).toContainText('9.358×10^−14');
  await both(page, '/lab/poissonproc busy', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('pp-t').fill('20');
  await expect(page.getByTestId('pp-error')).toHaveText('λt = 600 is too large; keep λt at most 500. Showing the last answer that worked.');
  await expect(page.getByTestId('pp-answer')).toContainText('λt = 30');
  await page.getByTestId('pp-t').fill('1');
  await page.getByTestId('pp-seed').fill('22');
  await expect(page.getByTestId('pp-error')).toHaveCount(0);
  await expect(page.getByTestId('pp-sample')).toHaveText('Seed 22: 27 events in [0, 1], against a mean of 30.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=poissonproc&seed=7');
  const set = practiceSet(7, 5, ['poissonproc']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Poisson process');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
