import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Turing machine lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('Turing machine lab: accept, reject, the step limit, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('turing');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 130');
  await page.getByTestId('lab-turing').click();
  await expect(page).toHaveURL(/\/lab\/turing$/);

  await expect(page.getByTestId('tm-answer')).toHaveText('Accepted');
  await expect(page.getByTestId('tm-verdict')).toHaveText('Accepted: the machine halts in the accepting state qa after 8 moves.');
  await expect(page.getByTestId('tm-tape')).toHaveText('Tape at the end: 1100');
  await expect(page.getByTestId('tm-machine')).toHaveText('Start state q0; accepting: qa; 3 states, 6 rules.');
  await expect(page.getByTestId('tm-table')).toContainText('[1]011');
  await expect(page.getByTestId('tm-table')).toContainText('halt');
  await expect(page.getByTestId('tm-ids')).toContainText('As instantaneous descriptions: q0 1011 ⊢ 1 q0 011 ⊢ ');
  await both(page, '/lab/turing increment', findings);

  await page.getByTestId('tm-example-1').click();
  await expect(page.getByTestId('tm-answer')).toHaveText('Accepted');
  await expect(page.getByTestId('tm-tape')).toHaveText('Tape at the end: XXYY');
  await page.getByTestId('tm-example-2').click();
  await expect(page.getByTestId('tm-answer')).toHaveText('Rejected');
  await expect(page.getByTestId('tm-verdict')).toHaveText('Rejected: in state q1 reading _ there is no rule, and q1 is not an accepting state (7 moves).');
  await page.getByTestId('tm-example-3').click();
  await expect(page.getByTestId('tm-answer')).toHaveText('Still running');
  await expect(page.getByTestId('tm-verdict')).toContainText('Not decided: the machine is still running after 300 moves on 00.');
  await expect(page.getByTestId('tm-more')).toHaveText('Showing the first 60 of 301 configurations.');
  await both(page, '/lab/turing step limit', findings);

  // Mistakes keep the last run.
  await page.getByTestId('tm-example-0').click();
  await page.getByTestId('tm-input').fill('102');
  await expect(page.getByTestId('tm-error')).toContainText('No rule reads the symbol 2');
  await expect(page.getByTestId('tm-tape')).toHaveText('Tape at the end: 1100');
  await page.getByTestId('tm-input').fill('111');
  await expect(page.getByTestId('tm-tape')).toHaveText('Tape at the end: 1000');
  await page.getByTestId('tm-accept').fill('qz');
  await expect(page.getByTestId('tm-error')).toContainText('The accepting state qz does not appear in any rule.');
  await page.getByTestId('tm-rules').fill('q0 1 -> q0 0');
  await expect(page.getByTestId('tm-error')).toContainText('is not a rule.');
  await expect(page.getByTestId('tm-tape')).toHaveText('Tape at the end: 1000');
  await page.getByTestId('tm-rules').fill('q0 a -> q0 b R\nq0 _ -> done _ S');
  await page.getByTestId('tm-accept').fill('done');
  await page.getByTestId('tm-input').fill('aaa');
  await expect(page.getByTestId('tm-error')).toHaveCount(0);
  await expect(page.getByTestId('tm-answer')).toHaveText('Accepted');
  await expect(page.getByTestId('tm-tape')).toHaveText('Tape at the end: bbb');
  await page.getByTestId('tm-input').fill('');
  await expect(page.getByTestId('tm-tape')).toHaveText('Tape at the end: blank');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=turing&seed=7');
  const set = practiceSet(7, 5, ['turing']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Tracing a Turing machine');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
