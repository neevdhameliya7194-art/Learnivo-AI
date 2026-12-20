import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The test coverage lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Coverage lab: statement, branch, condition and path coverage, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('short-circuit');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 424');
  await page.getByTestId('lab-coverage').click();
  await expect(page).toHaveURL(/\/lab\/coverage$/);

  await expect(page.getByTestId('cv-answer')).toHaveText('1 test: statement coverage 100% (6 of 6 nodes), branch coverage 50% (2 of 4 outcomes), condition coverage 50% (2 of 4) and path coverage 25% (1 of 4 paths).');
  await expect(page.getByTestId('cv-missing')).toHaveText('Not yet tested: branch node 2 false, branch node 4 false, condition x > 0 false, condition y > 0 false.');
  await expect(page.getByTestId('cv-cyclomatic')).toHaveText('Cyclomatic complexity V = E − N + 2 = 7 − 6 + 2 = 3, so a basis set needs 3 paths; the graph has 4 paths in all.');
  await expect(page.getByTestId('lab-note')).toHaveText('1. Test (1, 1) runs 1 → 2 → 3 → 4 → 5 → 6 and returns 2. Decisions: node 2: x > 0 is true → true; node 4: y > 0 is true → true.');
  await both(page, '/lab/coverage one test', findings);

  await page.getByTestId('cv-example-1').click();
  await expect(page.getByTestId('cv-answer')).toHaveText('2 tests: statement coverage 100% (6 of 6 nodes), branch coverage 100% (4 of 4 outcomes), condition coverage 100% (4 of 4) and path coverage 50% (2 of 4 paths).');
  await expect(page.getByTestId('cv-missing')).toHaveText('Every branch outcome and every condition outcome is tested.');

  await page.getByTestId('cv-example-3').click();
  await expect(page.getByTestId('cv-answer')).toHaveText('2 tests: statement coverage 100% (6 of 6 nodes), branch coverage 100% (4 of 4 outcomes), condition coverage 75% (6 of 8) and path coverage 50% (2 of 4 paths).');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('2. Test (−1, 5) runs 1 → 2 → 4 → 6 and returns 0. Decisions: node 2: x > 0 is false, so y > 0 is skipped → false; node 4: x == y is false, y < 0 is false → false.');
  await expect(page.getByTestId('cv-paths')).toContainText('1 → 2 → 4 → 6');
  await both(page, '/lab/coverage compound', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('cv-tests').fill('1, 1; 2');
  await expect(page.getByTestId('cv-error')).toHaveText('"2" is not a test. Write each test as two whole numbers x, y and separate tests with ";". Showing the last answer that worked.');
  await expect(page.getByTestId('cv-answer')).toContainText('condition coverage 75% (6 of 8)');
  await page.getByTestId('cv-tests').fill('1, 1; -1, 5; 2, 3; 0, -1');
  await expect(page.getByTestId('cv-error')).toHaveCount(0);
  await expect(page.getByTestId('cv-answer')).toHaveText('4 tests: statement coverage 100% (6 of 6 nodes), branch coverage 100% (4 of 4 outcomes), condition coverage 87.5% (7 of 8) and path coverage 100% (4 of 4 paths).');

  await page.getByTestId('cv-program-nested').click();
  await page.getByTestId('cv-tests').fill('5, 2; 1, 3; -2, -5');
  await expect(page.getByTestId('cv-answer')).toHaveText('3 tests: statement coverage 100% (7 of 7 nodes), branch coverage 83.3% (5 of 6 outcomes), condition coverage 83.3% (5 of 6) and path coverage 75% (3 of 4 paths).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=coverage&seed=7');
  const set = practiceSet(7, 5, ['coverage']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Test coverage of a program');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
