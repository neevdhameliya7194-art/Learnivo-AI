import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The multivalued dependency lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Multivalued dependency lab: groups, missing rows, 4NF split, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('multivalued');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 417');
  await page.getByTestId('lab-multivalued').click();
  await expect(page).toHaveURL(/\/lab\/mvd$/);

  await expect(page.getByTestId('mv-answer')).toHaveText('Course ↠ Teacher holds and is not trivial, and Course is not a superkey, so the table breaks 4NF. Split it into (Course, Teacher) and (Course, Book): the join gives back exactly the 6 rows.');
  await expect(page.getByTestId('mv-roles')).toHaveText('X = Course; Y = Teacher; Z = the rest = Book.');
  await expect(page.getByTestId('mv-groups')).toContainText('Smith | Jones');
  await expect(page.getByTestId('mv-join')).toHaveText('Natural join of the two projections: 6 rows against 6 in the table, so the split is lossless.');
  await both(page, '/lab/mvd course teacher book', findings);

  await page.getByTestId('mv-example-1').click();
  await expect(page.getByTestId('mv-answer')).toHaveText('Course ↠ Teacher does not hold: 1 row is missing, such as (DB, Jones, Navathe). Splitting into (Course, Teacher) and (Course, Book) would join back to 4 rows, 1 of them spurious.');
  await expect(page.getByTestId('mv-join')).toHaveText('Natural join of the two projections: 4 rows against 3 in the table, so 1 spurious.');
  await both(page, '/lab/mvd one row missing', findings);

  await page.getByTestId('mv-example-4').click();
  await expect(page.getByTestId('mv-answer')).toHaveText('Student ↠ Sport, Level holds and is not trivial, and Student is not a superkey, so the table breaks 4NF. Split it into (Student, Sport, Level) and (Student, Language): the join gives back exactly the 4 rows.');

  // Mistakes keep the last answer.
  await page.getByTestId('mv-mvd').fill('Student -> Sport');
  await expect(page.getByTestId('mv-error')).toContainText('Write the dependency as X ->> Y');
  await expect(page.getByTestId('mv-answer')).toContainText('Student ↠ Sport, Level holds');
  await page.getByTestId('mv-mvd').fill('Student ->> Language');
  await expect(page.getByTestId('mv-error')).toHaveCount(0);
  await expect(page.getByTestId('mv-answer')).toContainText('Student ↠ Language holds and is not trivial');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=mvd&seed=7');
  const set = practiceSet(7, 5, ['mvd']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Multivalued dependencies and 4NF');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
