import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Markov chain lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Markov chain lab: steps, the stationary distribution, special chains, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('markov');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 109');
  await page.getByTestId('lab-markov').click();
  await expect(page).toHaveURL(/\/lab\/markov$/);

  await expect(page.getByTestId('mk-answer')).toHaveText('After 3 steps: [0.844, 0.156]');
  await expect(page.getByTestId('mk-first')).toHaveCount(2);
  await expect(page.getByTestId('mk-first').first()).toHaveText('P(A after 1 step) = 1 × 0.9 + 0 × 0.5 = 0.9');
  await expect(page.getByTestId('mk-step')).toHaveCount(4);
  await expect(page.getByTestId('mk-step').nth(2)).toHaveText('Step 2: [0.86, 0.14]');
  await expect(page.getByTestId('mk-stationary')).toHaveText('Stationary distribution (πP = π, entries adding up to 1): π = [0.8333, 0.1667] for states A, B');
  await expect(page.getByTestId('mk-note')).toContainText('the chain is regular');
  await both(page, '/lab/markov two states', findings);

  await page.getByTestId('mk-example-1').click();
  await expect(page.getByTestId('mk-answer')).toHaveText('After 2 steps: [0.4, 0.37, 0.23]');
  await expect(page.getByTestId('mk-stationary')).toContainText('π = [0.4634, 0.3171, 0.2195] for states A, B, C');
  await page.getByTestId('mk-example-2').click();
  await expect(page.getByTestId('mk-answer')).toHaveText('After 3 steps: [0, 1]');
  await expect(page.getByTestId('mk-note')).toContainText('the chain is not regular');
  await page.getByTestId('mk-example-3').click();
  await expect(page.getByTestId('mk-answer')).toHaveText('After 4 steps: [0.7599, 0.2401]');
  await expect(page.getByTestId('mk-stationary')).toContainText('π = [1, 0]');
  await both(page, '/lab/markov absorbing', findings);

  // A long run shows the first five steps and the last one.
  await page.getByTestId('mk-steps').fill('30');
  await expect(page.getByTestId('mk-step')).toHaveCount(7);
  await expect(page.getByTestId('mk-step').last()).toContainText('…  Step 30:');

  // Mistakes keep the last answer.
  await page.getByTestId('mk-start').fill('1 1');
  await expect(page.getByTestId('mk-error')).toContainText('The starting distribution adds up to 2, but it must add up to 1.');
  await page.getByTestId('mk-start').fill('0 1');
  await page.getByTestId('mk-matrix').fill('1 0\n0.3 0.8');
  await expect(page.getByTestId('mk-error')).toContainText('Row B adds up to 1.1');
  await page.getByTestId('mk-matrix').fill('1 0\n0 1');
  await expect(page.getByTestId('mk-error')).toHaveCount(0);
  await expect(page.getByTestId('mk-stationary')).toContainText('more than one stationary distribution');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=markov&seed=7');
  const set = practiceSet(7, 5, ['markov']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Markov chains');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
