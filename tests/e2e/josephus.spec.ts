import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Josephus lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Josephus lab: the shrinking circle, the recurrence, k = 2, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('josephus');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 533');
  await page.getByTestId('lab-josephus').click();
  await expect(page).toHaveURL(/\/lab\/josephus$/);

  await expect(page.getByTestId('jo-answer')).toHaveText('With n = 7 and every 3rd person out, the order is 3, 6, 2, 7, 5, 1, and person 4 survives. The recurrence J(m) = (J(m − 1) + 3) mod m agrees: J(7) + 1 = 4.');
  await expect(page.getByTestId('lab-note')).toHaveText('Start: 7 people in a circle; counting starts at person 1.');
  for (let s = 0; s < 4; s++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Person 7 leaves (#4). Counting goes on from person 1.');
  await expect(page.getByTestId('jo-table')).toHaveText('Survivor for m = 1 … 7 (k = 3): 1, 2, 2, 1, 4, 1, 4');
  await both(page, '/lab/josephus 7', findings);

  await page.getByTestId('jo-example-1').click();
  await expect(page.getByTestId('jo-answer')).toHaveText('With n = 10 and every 2nd person out, the order is 2, 4, 6, 8, 10, 3, 7, 1, 9, and person 5 survives. Closed form: n = 2^3 + 2, so the survivor is 2·2 + 1 = 5.');
  await page.getByTestId('jo-example-2').click();
  await expect(page.getByTestId('jo-answer')).toContainText('and person 31 survives.');
  await both(page, '/lab/josephus 41', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('jo-n').fill('61');
  await expect(page.getByTestId('jo-error')).toContainText('The number of people n is a whole number from 1 to 60.');
  await expect(page.getByTestId('jo-answer')).toContainText('person 31 survives');
  await page.getByTestId('jo-n').fill('5');
  await page.getByTestId('jo-k').fill('1');
  await expect(page.getByTestId('jo-error')).toHaveCount(0);
  await expect(page.getByTestId('jo-answer')).toHaveText('With n = 5 and every person in turn out, the order is 1, 2, 3, 4, and person 5 survives. The recurrence J(m) = (J(m − 1) + 1) mod m agrees: J(5) + 1 = 5.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=josephus&seed=7');
  const set = practiceSet(7, 5, ['josephus']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Josephus problem');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
