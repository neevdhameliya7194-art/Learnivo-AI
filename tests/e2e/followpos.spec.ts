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

test('Regular expression straight to a DFA lab: tree steps, followpos, states, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('followpos');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 587');
  await page.getByTestId('lab-regular').click();
  await expect(page).toHaveURL(/\/lab\/followpos$/);

  await expect(page.getByTestId('fw-answer')).toHaveText('(a|b)*abb becomes a DFA with 4 states, without an NFA in between. No smaller DFA exists.');
  await expect(page.getByTestId('fw-follow')).toContainText('{1, 2, 3}');
  await expect(page.getByTestId('lab-note')).toHaveText('Leaf a is position 1: not nullable, firstpos = lastpos = {1}.');
  await expect(page.getByTestId('fw-line').first()).toHaveText('Start state A = firstpos of the root = {1, 2, 3}.');
  await expect(page.getByTestId('fw-line').last()).toHaveText('Accepting: D, the states that hold position 6, the end marker #.');
  await both(page, '/lab/followpos abb', findings);

  await page.getByTestId('fw-example-3').click();
  await expect(page.getByTestId('fw-answer')).toHaveText('aa|ba becomes a DFA with 5 states, without an NFA in between. It is not the smallest: 4 states are enough.');
  await expect(page.getByTestId('fw-dfa')).toContainText('∅');
  await both(page, '/lab/followpos dead state', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('fw-regex').fill('(ab');
  await expect(page.getByTestId('fw-error')).toHaveText('A bracket "(" is never closed. Showing the last answer that worked.');
  await expect(page.getByTestId('fw-answer')).toContainText('aa|ba');
  await page.getByTestId('fw-regex').fill('a*');
  await expect(page.getByTestId('fw-error')).toHaveCount(0);
  await expect(page.getByTestId('fw-answer')).toContainText('a* becomes a DFA with 1 state,');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=followpos&seed=7');
  const set = practiceSet(7, 5, ['followpos']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Regular expression to DFA');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
