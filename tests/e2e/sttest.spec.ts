import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The state transition testing lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('State transition testing lab: PIN entry coverage, a negative test, the covering suite, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('0-switch');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 511');
  await page.getByTestId('lab-state').click();
  await expect(page).toHaveURL(/\/lab\/sttest$/);

  await expect(page.getByTestId('st-answer')).toHaveText('5 states, 6 valid transitions and 14 invalid state–event pairs. Your 2 tests cover 5 of 6 transitions (83.33%) and 5 of 7 transition pairs (1-switch, 71.43%). A suite of 1 test covers every transition.');
  await expect(page.getByTestId('st-run-1')).toHaveText('Idle → PIN → Retry → Menu → Idle (t1, t3, t4, t6). Test 2 ends in Idle after 4 transitions.');
  await expect(page.getByTestId('st-uncovered')).toHaveText('Transitions not covered: t5 (Retry wrong). Pairs not covered: t3→t5, t6→t1.');
  await expect(page.getByTestId('st-invalid')).toHaveText('14 of 20 cells are empty: each is a negative test (the event must be rejected or ignored in that state).');
  await expect(page.getByTestId('st-suite-0')).toHaveText('Test 1: card ok eject card wrong ok eject card wrong wrong');
  await expect(page.getByTestId('lab-note')).toHaveText('Test 1 starts in Idle.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Test 1, event 1: Idle --card--> PIN (t1).');
  await both(page, '/lab/sttest PIN entry', findings);

  // A test that runs into an empty cell of the state table.
  await page.getByTestId('st-example-2').click();
  await expect(page.getByTestId('st-answer')).toHaveText('6 states, 5 valid transitions and 19 invalid state–event pairs. Your 2 tests cover 4 of 5 transitions (80%) and 2 of 3 transition pairs (1-switch, 66.67%). A suite of 3 tests covers every transition.');
  await expect(page.getByTestId('st-run-1')).toHaveText('New → Cancelled (t2). Test 2 stops at event 2: Cancelled has no transition for pay (a negative test).');
  await expect(page.getByTestId('st-suite-2')).toHaveText('Test 3: pay cancel');
  await page.getByTestId('st-example-1').click();
  await expect(page.getByTestId('st-answer')).toContainText('2 of 4 transitions (50%) and 1 of 8 transition pairs (1-switch, 12.5%)');
  await both(page, '/lab/sttest turnstile', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('st-machine').fill('A go B\nA go C');
  await expect(page.getByTestId('st-error')).toHaveText('Line 2: A already goes to B on go. A state can have only one transition for each event. Showing the last answer that worked.');
  await expect(page.getByTestId('st-answer')).toContainText('2 states, 4 valid transitions');
  await page.getByTestId('st-machine').fill('A go B\nB back A');
  await page.getByTestId('st-tests').fill('go back go');
  await expect(page.getByTestId('st-error')).toHaveCount(0);
  await expect(page.getByTestId('st-answer')).toHaveText('2 states, 2 valid transitions and 2 invalid state–event pairs. Your 1 test covers 2 of 2 transitions (100%) and 2 of 2 transition pairs (1-switch, 100%). A suite of 1 test covers every transition.');
  await expect(page.getByTestId('st-uncovered')).toHaveText('Every transition is covered (0-switch coverage 100%). Every pair is covered (1-switch coverage 100%).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=sttest&seed=7');
  const set = practiceSet(7, 5, ['sttest']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('State transition testing');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
