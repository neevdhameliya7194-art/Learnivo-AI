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

test('ABA lab: broken stack, version tag, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('lock-free');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 823');
  await page.getByTestId('lab-aba').click();
  await expect(page).toHaveURL(/\/lab\/abastack$/);

  await expect(page.getByTestId('ab-answer')).toHaveText('The CAS succeeds but the stack is broken: the stack points to freed node B.');
  await expect(page.getByTestId('ab-expected')).toHaveText('The stack should hold: C.');
  await expect(page.getByTestId('ab-actual')).toHaveText('Following the pointers gives: B, C.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('2. T1 starts a pop. It remembers top = A, next = B, and is then paused.');
  await both(page, '/lab/abastack paused', findings);
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('6. T1 wakes up. CAS finds A on top, as remembered, so it succeeds and sets top = B.');
  await both(page, '/lab/abastack broken', findings);
  await page.getByTestId('ab-tagged').click();
  await expect(page.getByTestId('ab-answer')).toHaveText('The CAS fails, T1 tries again, and the stack stays correct.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('ab-actual')).toHaveText('Following the pointers gives: C.');
  await both(page, '/lab/abastack tagged', findings);
  await page.getByTestId('ab-example-3').click();
  await expect(page.getByTestId('ab-answer')).toContainText('This time no harm is done.');
  // Mistakes keep the last answer.
  await page.getByTestId('ab-ops').fill('push B');
  await expect(page.getByTestId('ab-error')).toHaveText('B is still in the stack, so it cannot be pushed again. Showing the last answer that worked.');
  await expect(page.getByTestId('ab-answer')).toContainText('This time no harm is done.');
  await page.getByTestId('ab-ops').fill('pop push D push A');
  await expect(page.getByTestId('ab-error')).toHaveCount(0);
  await expect(page.getByTestId('ab-answer')).toHaveText('The CAS succeeds but the stack is broken: node D is lost.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=abastack&seed=7');
  const set = practiceSet(7, 5, ['abastack']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('The ABA problem');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
