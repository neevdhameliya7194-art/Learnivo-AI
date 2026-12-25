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

test('asynchronous race lab: critical, noncritical, endless, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('critical races');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 729');
  await page.getByTestId('lab-races').click();
  await expect(page).toHaveURL(/\/lab\/asyncrace$/);

  await expect(page.getByTestId('ar-answer')).toHaveText('Not safe: of 4 input changes, 1 critical race.');
  await expect(page.getByTestId('ar-case')).toHaveText('From 00, x changes from 0 to 1: critical race. The circuit can end in 01 or 10 or 11.');
  await expect(page.getByTestId('ar-graph')).toHaveAttribute('aria-label', 'Possible changes: 00 to 10, 00 to 01, 00 to 11. Stable at the end: 01, 10, 11.');
  await expect(page.getByTestId('ar-line').first()).toHaveText('00: next state 11. y1 and y2 must change: a race. The circuit can go to 10, 01, 11.');
  await both(page, '/lab/asyncrace critical', findings);
  await page.getByTestId('ar-case-3').click();
  await expect(page.getByTestId('ar-case')).toHaveText('From 11, x changes from 1 to 0: noncritical race. Every order ends in 00.');

  await page.getByTestId('ar-example-2').click();
  await expect(page.getByTestId('ar-answer')).toHaveText('Not safe: of 2 input changes, 2 that can change for ever.');
  await expect(page.getByTestId('ar-case')).toHaveText('From 00, x changes from 0 to 1: the circuit can change for ever between 00, 01, 11, 10.');
  await both(page, '/lab/asyncrace cycle', findings);
  await page.getByTestId('ar-example-3').click();
  await expect(page.getByTestId('ar-answer')).toHaveText('Safe: each of the 2 input changes ends in one certain state.');
  await page.getByTestId('ar-example-4').click();
  await expect(page.getByTestId('ar-case')).toHaveText('From 000, x changes from 0 to 1: critical race. The circuit can end in 001 or 011 or 110.');
  await both(page, '/lab/asyncrace cube', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ar-text').fill('00: 00 11\n01: 00 11\n11: 00 12\n10: 00 11');
  await expect(page.getByTestId('ar-error')).toHaveText('Row 11: 12 is not a state. Use 2 digits, 0 or 1. Showing the last answer that worked.');
  await expect(page.getByTestId('ar-case')).toContainText('From 000');
  await page.getByTestId('ar-text').fill('00: 00 11\n01: 00 11\n11: 00 11\n10: 00 11');
  await expect(page.getByTestId('ar-error')).toHaveCount(0);
  await expect(page.getByTestId('ar-answer')).toHaveText('Safe: each of the 2 input changes ends in one certain state.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=asyncrace&seed=7');
  const set = practiceSet(7, 5, ['asyncrace']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Races in asynchronous circuits');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
