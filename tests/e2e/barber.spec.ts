import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The sleeping barber lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Sleeping barber lab: waking, waiting, leaving, step by step, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('barber');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 560');
  await page.getByTestId('lab-sleeping').click();
  await expect(page).toHaveURL(/\/lab\/barber$/);

  await expect(page.getByTestId('bb-answer')).toHaveText('5 of 6 customers served; C4 left without a haircut. Average wait 3.4 min, at most 2 waiting at once. The last haircut ends at 23; the barber slept 4 of those 23 minutes.');
  await expect(page.getByTestId('lab-note')).toHaveText('1. Minute 0: C1 arrives and finds the barber asleep, wakes the barber and sits straight in the barber chair; done at 5.');
  for (let k = 0; k < 3; k++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('4. Minute 3: C4 arrives; all 2 waiting chairs are taken, so C4 leaves without a haircut.');
  await expect(page.getByTestId('bb-semaphores')).toHaveText('Semaphores now: customers = 2 (people waiting), barber = busy, waiting chairs free = 0.');
  await expect(page.getByTestId('bb-table')).toContainText('left');
  await both(page, '/lab/barber busy', findings);

  await page.getByTestId('bb-example-2').click();
  await expect(page.getByTestId('bb-answer')).toHaveText('4 of 7 customers served; C3, C4, C5 left without a haircut. Average wait 1.5 min, at most 1 waiting at once. The last haircut ends at 13; the barber slept 2 of those 13 minutes.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('3. Minute 1: C3 arrives; the only waiting chair is taken, so C3 leaves without a haircut.');
  await both(page, '/lab/barber rush', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('bb-customers').fill('5/2 3/2');
  await expect(page.getByTestId('bb-error')).toContainText('List customers in the order they arrive: C2 arrives before C1.');
  await expect(page.getByTestId('bb-answer')).toContainText('4 of 7 customers served');
  await page.getByTestId('bb-chairs').fill('0');
  await page.getByTestId('bb-customers').fill('0/4 2/1 4/1 5/3');
  await expect(page.getByTestId('bb-error')).toHaveCount(0);
  await expect(page.getByTestId('bb-answer')).toHaveText('3 of 4 customers served; C2 left without a haircut. Average wait 0 min, at most 0 waiting at once. The last haircut ends at 8; the barber slept 0 of those 8 minutes.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=barber&seed=7');
  const set = practiceSet(7, 5, ['barber']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Sleeping barber');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
