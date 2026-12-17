import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Mealy and Moore lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Mealy and Moore lab: split states, outputs on transitions, both runs, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('splitting states');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 346');
  await page.getByTestId('lab-mealy').click();
  await expect(page).toHaveURL(/\/lab\/mealymoore$/);

  await expect(page.getByTestId('mm-answer')).toHaveText('The 4-state Mealy machine becomes a 6-state Moore machine; on 0110 the outputs are 0101 and 1·0101.');
  await expect(page.getByTestId('mm-step-1')).toHaveText('Transitions into q2 output 0 and 1, so q2 splits into q20, q21.');
  await expect(page.getByTestId('mm-result')).toContainText('q41');
  await expect(page.getByTestId('lab-note')).toHaveText('Input 1, 0: the Mealy machine goes q1 → q3 and outputs 0; the Moore machine enters q3, whose output is 0.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Input 3, 1: the Mealy machine goes q1 → q2 and outputs 0; the Moore machine enters q20, whose output is 0.');
  await both(page, '/lab/mealymoore Mealy to Moore', findings);

  await page.getByTestId('mm-example-1').click();
  await expect(page.getByTestId('mm-answer')).toHaveText('The 3-state Moore machine becomes a 3-state Mealy machine; on 0011 the outputs are 0·1100 and 1100.');
  await expect(page.getByTestId('mm-step-1')).toHaveText('A: 0 → B outputs 1, 1 → A outputs 0.');
  await both(page, '/lab/mealymoore Moore to Mealy', findings);

  await page.getByTestId('mm-example-2').click();
  await expect(page.getByTestId('mm-answer')).toHaveText('The 2-state Mealy machine becomes a 2-state Moore machine; on 1011 the outputs are 1101 and 0·1101.');

  // Mistakes keep the last answer.
  await page.getByTestId('mm-table').fill('A: 0>B/1');
  await expect(page.getByTestId('mm-error')).toHaveText('State A moves to B on 0, but B has no line of its own. Showing the last answer that worked.');
  await expect(page.getByTestId('mm-answer')).toContainText('2-state Mealy machine');
  await page.getByTestId('mm-table').fill('S: a>X/y b>X/n\nX: a>X/y b>X/n');
  await expect(page.getByTestId('mm-error')).toHaveText('The test string uses "1", which is not an input of the machine (a, b). Showing the last answer that worked.');
  await page.getByTestId('mm-test').fill('');
  await expect(page.getByTestId('mm-error')).toHaveCount(0);
  await expect(page.getByTestId('mm-answer')).toHaveText('The 2-state Mealy machine becomes a 3-state Moore machine.');
  await expect(page.getByTestId('mm-step-0')).toHaveText('S has no incoming transition, so it stays one state; it is given output y (any output would do).');
  await expect(page.getByTestId('lab-note')).toHaveText('Type a test string to run both machines.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=mealymoore&seed=7');
  const set = practiceSet(7, 5, ['mealymoore']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Mealy and Moore conversion');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
