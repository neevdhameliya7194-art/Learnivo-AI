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

test('Earth pressure lab: states, water, surface load, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('retaining wall');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 554');
  await page.getByTestId('lab-earth').click();
  await expect(page).toHaveURL(/\/lab\/earthpress$/);

  await expect(page.getByTestId('ep-answer')).toHaveText('The active thrust is 108 kN on each metre of wall, acting 2 m above the base.');
  await expect(page.getByTestId('ep-line').first()).toHaveText('Ka = (1 − sin φ) ÷ (1 + sin φ) = (1 − 0.5) ÷ (1 + 0.5) = 0.3333.');
  await both(page, '/lab/earthpress dry sand', findings);

  await page.getByTestId('ep-example-1').click();
  await expect(page.getByTestId('ep-line').last()).toHaveText('With the same soil fully drained it would be 108 kN/m. That is why walls have weep holes.');
  await expect(page.getByTestId('ep-answer')).toHaveText('The active thrust is 165.7 kN on each metre of wall, acting 1.768 m above the base.');
  await both(page, '/lab/earthpress blocked drain', findings);
  await page.getByTestId('ep-example-2').click();
  await both(page, '/lab/earthpress road on top', findings);
  await page.getByTestId('ep-example-3').click();
  await expect(page.getByTestId('ep-answer')).toHaveText('The passive thrust is 108 kN on each metre of wall, acting 0.6667 m above the base.');

  // Mistakes keep the last answer.
  await page.getByTestId('ep-water').fill('2');
  await expect(page.getByTestId('ep-error')).toHaveText('The water table must be 0 or more and less than 2 m deep. Leave it empty for dry soil. Showing the last answer that worked.');
  await expect(page.getByTestId('ep-answer')).toContainText('The passive thrust is 108 kN');
  await page.getByTestId('ep-water').fill('');
  await page.getByTestId('ep-state-rest').click();
  await expect(page.getByTestId('ep-error')).toHaveCount(0);
  await expect(page.getByTestId('ep-answer')).toHaveText('The at-rest thrust is 18 kN on each metre of wall, acting 0.6667 m above the base.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=earthpress&seed=7');
  const set = practiceSet(7, 5, ['earthpress']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Earth pressure on a wall');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
