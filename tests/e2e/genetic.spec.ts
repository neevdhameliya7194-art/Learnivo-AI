import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The genetic algorithm lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Genetic algorithm lab: fitness, roulette selection, crossover, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('roulette');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 585');
  await page.getByTestId('lab-genetic').click();
  await expect(page).toHaveURL(/\/lab\/genetic$/);

  await expect(page.getByTestId('ga-answer')).toHaveText('Average fitness rises from 292.5 to 438.5 and the best rises from 576 to 729 in one generation.');
  await expect(page.getByTestId('ga-totals')).toHaveText('Fitness x². Total 1170 → 1754. New population: 01100 11001 11011 10000.');
  await expect(page.getByTestId('ga-picks')).toHaveText('Mating pool: r1 = 0.1 → 01101; r2 = 0.5 → 11000; r3 = 0.3 → 11000; r4 = 0.9 → 10011.');
  await expect(page.getByTestId('ga-table')).toContainText('0.4923');
  await expect(page.getByTestId('ga-pairs')).toContainText('0110|1 1100|0');
  await both(page, '/lab/genetic classic', findings);

  // The same strings with a different fitness.
  await page.getByTestId('ga-fit-ones').click();
  await expect(page.getByTestId('ga-answer')).toHaveText('Average fitness rises from 2.25 to 2.75 and the best stays at 3 in one generation.');

  await page.getByTestId('ga-example-2').click();
  await expect(page.getByTestId('ga-answer')).toHaveText('Average fitness falls from 4 to 3.833 and the best stays at 5 in one generation.');
  await both(page, '/lab/genetic eight bits', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ga-sites').fill('4 2 8');
  await expect(page.getByTestId('ga-error')).toHaveText('A crossover site is a whole number from 1 to 7: the number of bits kept from the first parent. Showing the last answer that worked.');
  await expect(page.getByTestId('ga-answer')).toContainText('falls from 4 to 3.833');
  await page.getByTestId('ga-sites').fill('4 2 6');
  await expect(page.getByTestId('ga-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=genetic&seed=7');
  const set = practiceSet(7, 5, ['genetic']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Genetic algorithm');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
