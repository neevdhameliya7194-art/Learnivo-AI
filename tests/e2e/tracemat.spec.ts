import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The traceability matrix lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Traceability matrix lab: gaps, orphans, impact, smallest set, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('traceability');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 805');
  await page.getByTestId('lab-traceability').click();
  await expect(page).toHaveURL(/\/lab\/tracemat$/);

  await expect(page.getByTestId('tm-answer')).toHaveText('5 of 6 requirements have a test: 83.33% coverage. R5 has none. T6 traces to no listed requirement. After a change to R2, run T1 and T2 again.');
  await expect(page.getByTestId('tm-table')).toContainText('not tested');
  await expect(page.getByTestId('tm-verified')).toHaveText('Coverage counts requirements with a test (83.33%). With every one of their tests passing: 66.67%.');
  await expect(page.getByTestId('tm-smallest')).toHaveText('T1, T3 and T5 (3 of 6) already touch every requirement that has a test. That is useful for a quick check, but the other tests may still catch faults these miss.');
  await both(page, '/lab/tracemat gaps', findings);

  await page.getByTestId('tm-example-1').click();
  await expect(page.getByTestId('tm-answer')).toHaveText('4 of 4 requirements have a test: 100% coverage. After a change to R3, run T2 and T3 again.');
  await expect(page.getByTestId('tm-dangling')).toHaveCount(0);
  await both(page, '/lab/tracemat full coverage', findings);

  await page.getByTestId('tm-example-2').click();
  await expect(page.getByTestId('tm-dangling')).toHaveText('Links to a requirement that is not in the list: T2 → R9, T3 → R9. It may have been deleted or mistyped.');
  await both(page, '/lab/tracemat deleted requirement', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('tm-tests').fill('T1 R1');
  await expect(page.getByTestId('tm-error')).toHaveText('"T1 R1" needs a colon after the test name, such as T1: R1 R2. Showing the last answer that worked.');
  await expect(page.getByTestId('tm-answer')).toContainText('2 of 3 requirements have a test');
  await page.getByTestId('tm-tests').fill('T1: R1 R2 R3');
  await expect(page.getByTestId('tm-error')).toHaveCount(0);
  await expect(page.getByTestId('tm-answer')).toHaveText('3 of 3 requirements have a test: 100% coverage. After a change to R1 and R2, run T1 again.');
  await expect(page.getByTestId('tm-smallest')).toHaveText('T1 (1 of 1) already touches every requirement that has a test. None can be left out.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=tracemat&seed=7');
  const set = practiceSet(7, 5, ['tracemat']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Traceability matrix');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
