import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Debouncing lab: bounces, samples, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('bounce equal samples');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 796');
  await page.getByTestId('lab-debouncing').click();
  await expect(page).toHaveURL(/\/lab\/debounce$/);

  await expect(page.getByTestId('dbn-answer')).toHaveText('The contact closes 5 times. The clean output shows 1 press, 11 ms after the first contact.');
  await expect(page.getByTestId('dbn-ignored')).toHaveText('A pulse shorter than (4 − 1) × 2 = 6 ms can never pass.');
  await expect(page.getByTestId('dbn-sure')).toHaveText('A steady level of 4 × 2 = 8 ms or longer is always seen.');
  await expect(page.getByTestId('dbn-table')).toContainText('4 ✓');
  await both(page, '/lab/debounce one press', findings);
  await page.getByTestId('dbn-example-1').click();
  await expect(page.getByTestId('dbn-answer')).toHaveText('The contact closes 5 times. The clean output shows 5 presses, 0 ms after the first contact.');
  await expect(page.getByTestId('dbn-ignored')).toContainText('With one sample there is no filter');
  await page.getByTestId('dbn-example-2').click();
  await expect(page.getByTestId('dbn-answer')).toHaveText('The contact closes 6 times. The clean output shows no press.');
  await page.getByTestId('dbn-need').fill('3');
  await expect(page.getByTestId('dbn-answer')).toContainText('The clean output shows 2 presses');
  // Mistakes keep the last answer.
  await page.getByTestId('dbn-changes').fill('5 4');
  await expect(page.getByTestId('dbn-error')).toHaveText('The times must go up: 4 comes after 5. Showing the last answer that worked.');
  await expect(page.getByTestId('dbn-answer')).toContainText('The clean output shows 2 presses');
  await page.getByTestId('dbn-example-0').click();
  await expect(page.getByTestId('dbn-error')).toHaveCount(0);
  await page.getByTestId('dbn-close').click();
  await both(page, '/lab/debounce close up', findings);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=debounce&seed=7');
  const set = practiceSet(7, 5, ['debounce']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Switch debouncing');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
