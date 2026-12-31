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

test('Brzozowski lab: five stages, sets of states, a test word, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('brzozowski');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 808');
  await page.getByTestId('lab-reversing').click();
  await expect(page).toHaveURL(/\/lab\/brzo$/);

  await expect(page.getByTestId('bz-answer')).toHaveText('The smallest DFA has 3 states. Your machine has 6, and the DFA for the reversed words has 3.');
  await expect(page.getByTestId('bz-stage')).toHaveText('1. Your machine');
  await expect(page.getByTestId('bz-table')).toHaveCount(0);
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Every arrow is turned round. It can start in C, D, E and accepts in A. It accepts your words read backwards, but it may have a choice.');
  await both(page, '/lab/brzo reversed', findings);
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Sets of states, from the start set {C, D, E}: 3 states. This DFA accepts exactly the reversed words.');
  await expect(page.getByTestId('bz-table')).toContainText('{C, D, E}');
  await expect(page.getByTestId('bz-wordline')).toHaveText('001 goes A → A → A → B in the smallest DFA: accepted. Backwards, 100 goes 1 → 2 → 2 → 2 in the DFA of stage 3: accepted too.');

  await page.getByTestId('bz-example-2').click();
  await expect(page.getByTestId('bz-answer')).toHaveText('The smallest DFA has 5 states. Your machine has 4, and the DFA for the reversed words has 8.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('bz-stage')).toHaveText('5. Made deterministic again');
  await both(page, '/lab/brzo five states', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('bz-word').fill('01x');
  await expect(page.getByTestId('bz-error')).toHaveText('"x" in the test word is not an input symbol of the machine. Showing the last answer that worked.');
  await expect(page.getByTestId('bz-answer')).toContainText('5 states');
  // Playwright empties a field with a separate Delete key, which can get lost on a busy computer.
  await expect(async () => {
    await page.getByTestId('bz-word').fill('');
    await expect(page.getByTestId('bz-word')).toHaveValue('', { timeout: 1000 });
  }).toPass();
  await expect(page.getByTestId('bz-error')).toHaveCount(0);
  await expect(page.getByTestId('bz-wordline')).toContainText('ε goes A in the smallest DFA: rejected.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=brzo&seed=7');
  const set = practiceSet(7, 5, ['brzo']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Reversing a DFA');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
