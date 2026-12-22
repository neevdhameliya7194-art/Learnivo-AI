import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The readers and writers lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Readers and writers lab: three policies, stepping, starvation, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('readers');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 497');
  await page.getByTestId('lab-readers').click();
  await expect(page).toHaveURL(/\/lab\/readwrite$/);

  await expect(page.getByTestId('rw-answer')).toHaveText('Readers first: 4 entries, 4 steps of waiting in all; nobody left waiting.');
  await expect(page.getByTestId('rw-compare')).toContainText('Writers first');
  await expect(page.getByTestId('lab-note')).toHaveText('1. R1+: R1 starts reading.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('3. W1+: W1 must wait: R1, R2 are reading.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('rw-state')).toHaveText('Reading: R1, R2, R3 · Writing: nobody · Waiting: W1');
  await both(page, '/lab/readwrite readers first', findings);

  await page.getByTestId('rw-policy-writers').click();
  await expect(page.getByTestId('rw-answer')).toHaveText('Writers first: 4 entries, 7 steps of waiting in all; nobody left waiting.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('8. W1−: W1 leaves. R3 goes in.');
  await page.getByTestId('rw-policy-fair').click();
  await expect(page.getByTestId('rw-answer')).toHaveText('Fair (arrival order): 4 entries, 7 steps of waiting in all; nobody left waiting.');

  await page.getByTestId('rw-example-1').click();
  await page.getByTestId('rw-policy-readers').click();
  await expect(page.getByTestId('rw-answer')).toHaveText('Readers first: 5 entries, 7 steps of waiting in all; nobody left waiting.');
  await expect(page.getByTestId('rw-waits')).toContainText('7');
  await page.getByTestId('rw-example-2').click();
  await page.getByTestId('rw-policy-fair').click();
  await expect(page.getByTestId('rw-answer')).toHaveText('Fair (arrival order): 3 entries, 11 steps of waiting in all; still waiting at the end: R2.');
  await page.getByTestId('rw-example-3').click();
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('10. R3−: R3 leaves.');
  await expect(page.getByTestId('rw-answer')).toHaveText('Fair (arrival order): 5 entries, 15 steps of waiting in all; nobody left waiting.');
  await both(page, '/lab/readwrite fair queue', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('rw-steps').fill('R1+ X2+');
  await expect(page.getByTestId('rw-error')).toHaveText('"X2+" is not a step. Write a reader R1 to R9 or a writer W1 to W9 followed by + (asks to come in) or − (leaves). Showing the last answer that worked.');
  await expect(page.getByTestId('rw-answer')).toHaveText('Fair (arrival order): 5 entries, 15 steps of waiting in all; nobody left waiting.');
  await page.getByTestId('rw-steps').fill('R1- W1-');
  await expect(page.getByTestId('rw-error')).toHaveText('No process asks to come in: add a step with +, such as R1+. Showing the last answer that worked.');
  await page.getByTestId('rw-steps').fill('W1+ R1+ W1- R1-');
  await expect(page.getByTestId('rw-error')).toHaveCount(0);
  await expect(page.getByTestId('rw-answer')).toHaveText('Fair (arrival order): 2 entries, 1 step of waiting in all; nobody left waiting.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=rw&seed=7');
  const set = practiceSet(7, 5, ['rw']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Readers–writers problem');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
