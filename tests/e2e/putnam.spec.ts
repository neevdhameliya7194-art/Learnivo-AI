import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Putnam lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Putnam lab: software equation, Rayleigh curve, schedule trade-off, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('rayleigh');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 587');
  await page.getByTestId('lab-putnam').click();
  await expect(page).toHaveURL(/\/lab\/putnam$/);

  await expect(page.getByTestId('pt-answer')).toHaveText('K = 62.5 person-years, 24.59 of them before delivery at 2 years, with a peak of 18.95 people. In 1.8 years: 95.26 person-years (×1.524).');
  await expect(page.getByTestId('pt-steps')).toContainText('Delivering in 1.8 years instead: K2 = K (td/td2)⁴ = 62.5 × (2/1.8)⁴ = 95.26 person-years, 1.524 times the effort, with a peak of 32.1 people.');
  await expect(page.getByTestId('pt-compare')).toHaveText('1.8 years needs 1.524 times the planned effort.');
  await both(page, '/lab/putnam systems software', findings);

  await page.getByTestId('pt-example-2').click();
  await expect(page.getByTestId('pt-answer')).toHaveText('K = 98.77 person-years, 38.86 of them before delivery at 3 years, with a peak of 19.97 people. In 2 years: 500 person-years (×5.063).');
  await expect(page.getByTestId('pt-compare')).toHaveText('2 years is below 75% of the planned time: treated as impossible.');
  await both(page, '/lab/putnam squeezed', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('pt-example-0').click();
  await page.getByTestId('pt-c').fill('20');
  await expect(page.getByTestId('pt-error')).toContainText('The productivity parameter C must be between 100 and 100,000.');
  await expect(page.getByTestId('pt-answer')).toContainText('K = 62.5 person-years');
  await page.getByTestId('pt-c').fill('10000');
  await page.getByTestId('pt-td2').fill('2.5');
  await expect(page.getByTestId('pt-error')).toHaveCount(0);
  await expect(page.getByTestId('pt-answer')).toHaveText('K = 62.5 person-years, 24.59 of them before delivery at 2 years, with a peak of 18.95 people. In 2.5 years: 25.6 person-years (×0.4096).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=putnam&seed=7');
  const set = practiceSet(7, 5, ['putnam']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Putnam resource allocation model');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
