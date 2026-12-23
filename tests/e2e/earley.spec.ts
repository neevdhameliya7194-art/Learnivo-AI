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

test('Earley lab: chart, ambiguity, empty rules, errors, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('earley');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 581');
  await page.getByTestId('lab-earley').click();
  await expect(page).toHaveURL(/\/lab\/earley$/);

  await expect(page.getByTestId('ea-answer')).toHaveText('Accepted: “id + id * id” belongs to the language.');
  await expect(page.getByTestId('ea-line').nth(3)).toHaveText('Items in the sets: 0: 6, 1: 5, 2: 5, 3: 5, 4: 3, 5: 5. 29 in all.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Set 1: 5 items, 1 by reading id, 4 by completing.');
  await both(page, '/lab/earley expression', findings);
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Set 5: 5 items, 1 by reading id, 4 by completing. E → E + T · (0) is complete: the input is accepted.');

  await page.getByTestId('ea-example-1').click();
  await expect(page.getByTestId('ea-answer')).toHaveText('Not accepted. After “id +” the parser can go on only with ( or id, but * comes next.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toContainText('No item can read *, so the parse stops.');
  await both(page, '/lab/earley mistake', findings);
  await page.getByTestId('ea-example-2').click();
  await expect(page.getByTestId('ea-line').nth(3)).toHaveText('Items in the sets: 0: 2, 1: 4, 2: 6, 3: 8. 20 in all.');
  await page.getByTestId('ea-example-3').click();
  await expect(page.getByTestId('ea-answer')).toHaveText('Accepted: “a a b b” belongs to the language.');

  // Mistakes keep the last answer.
  await page.getByTestId('ea-text').fill('a c');
  await expect(page.getByTestId('ea-error')).toHaveText('"c" is not a terminal of this grammar. Its terminals are: a b. Showing the last answer that worked.');
  await expect(page.getByTestId('ea-answer')).toHaveText('Accepted: “a a b b” belongs to the language.');
  await page.getByTestId('ea-text').fill('a a b');
  await expect(page.getByTestId('ea-error')).toHaveCount(0);
  await expect(page.getByTestId('ea-answer')).toHaveText('Not accepted. The input ends too early. After “a a b” the parser can go on only with b.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=earley&seed=7');
  const set = practiceSet(7, 5, ['earley']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Earley parsing');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
