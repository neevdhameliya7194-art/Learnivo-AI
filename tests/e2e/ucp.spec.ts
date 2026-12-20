import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The use case points lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('use case points lab: weights, factors, UCP and effort, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('karner');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 422');
  await page.getByTestId('lab-use').click();
  await expect(page).toHaveURL(/\/lab\/ucp$/);

  const steps = page.getByTestId('uc-step');
  await expect(page.getByTestId('uc-answer')).toHaveText('86.27 use case points, about 1725 person-hours');
  await expect(steps).toHaveCount(7);
  await expect(steps.nth(0)).toHaveText('UAW = 1 × 2 + 2 × 2 + 3 × 3 = 15 (simple, average and complex actors).');
  await expect(steps.nth(1)).toHaveText('Use cases: 2 simple (up to 3 transactions), 3 average (4 to 7), 2 complex (more than 7). UUCW = 5 × 2 + 10 × 3 + 15 × 2 = 70.');
  await expect(steps.nth(3)).toHaveText('TFactor = Σ weight × rating = 42; TCF = 0.6 + 0.01 × 42 = 1.02.');
  await expect(steps.nth(4)).toHaveText('EFactor = Σ weight × rating = 13.5; ECF = 1.4 − 0.03 × 13.5 = 0.995.');
  await expect(page.getByTestId('uc-tech-row')).toHaveCount(13);
  await expect(page.getByTestId('uc-env-row').nth(6)).toHaveText('E7 Part-time staff: weight −1 × rating 3 = −3');
  await both(page, '/lab/ucp average', findings);

  await page.getByTestId('uc-example-1').click();
  await expect(page.getByTestId('uc-answer')).toHaveText('93.07 use case points, about 1861 person-hours');
  await expect(steps.nth(5)).toHaveText('UCP = UUCP × TCF × ECF = 111 × 0.975 × 0.86 = 93.07.');
  await page.getByTestId('uc-example-2').click();
  await expect(page.getByTestId('uc-answer')).toHaveText('19.14 use case points, about 382.7 person-hours');
  await both(page, '/lab/ucp library', findings);
  await page.getByTestId('uc-example-3').click();
  await expect(page.getByTestId('uc-answer')).toHaveText('186 use case points, about 5209 person-hours');
  await expect(steps.nth(6)).toHaveText('Effort = UCP × 28 hours = 5209 person-hours (about 32.55 person-months of 160 hours).');

  // Mistakes keep the last answer.
  await page.getByTestId('uc-tech').fill('5 4 3');
  await expect(page.getByTestId('uc-error')).toHaveText('Type 13 technical ratings from 0 to 5, one for each of T1 to T13 (you typed 3). Showing the last answer that worked.');
  await expect(page.getByTestId('uc-answer')).toHaveText('186 use case points, about 5209 person-hours');
  await page.getByTestId('uc-tech').fill('5 4 3 5 2 1 2 3 4 5 4 3 2');
  await expect(page.getByTestId('uc-error')).toHaveCount(0);
  await page.getByTestId('uc-useCases').fill('8 0');
  await expect(page.getByTestId('uc-error')).toContainText('"0" is not a number of transactions; each use case has at least 1.');
  await page.getByTestId('uc-useCases').fill('8 9 12 6 10 4 15 7');
  await page.getByTestId('uc-complex').fill('0');
  await page.getByTestId('uc-average').fill('0');
  await expect(page.getByTestId('uc-error')).toContainText('A system needs at least one actor.');
  await page.getByTestId('uc-average').fill('2');
  await page.getByTestId('uc-complex').fill('5');
  await expect(page.getByTestId('uc-error')).toHaveCount(0);
  await expect(page.getByTestId('uc-answer')).toHaveText('186 use case points, about 5209 person-hours');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=ucp&seed=7');
  const set = practiceSet(7, 5, ['ucp']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Use case points');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
