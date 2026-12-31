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

test('Design structure matrix lab: order, blocks, feedback, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('structure matrix');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 808');
  await page.getByTestId('lab-design').click();
  await expect(page).toHaveURL(/\/lab\/dsm$/);

  await expect(page.getByTestId('ds-answer')).toHaveText('New order: Specs, (Design Prices), Database, Code, Tests, Release. Feedback marks: 8 before, 1 now. 1 block of tasks that need each other.');
  await expect(page.getByTestId('ds-guess')).toHaveText('Start with a guess: Prices for Design. Then go round the block until nothing changes.');
  await both(page, '/lab/dsm new order', findings);
  await page.getByTestId('ds-old').click();
  await both(page, '/lab/dsm as typed', findings);
  await page.getByTestId('ds-example-1').click();
  await expect(page.getByTestId('ds-answer')).toHaveText('New order: Plan, Base, Garden, Walls, Roof, Paint. Feedback marks: 4 before, 0 now. No tasks need each other in a circle.');
  await expect(page.getByTestId('ds-steps')).toContainText('Base, Garden');
  await page.getByTestId('ds-example-2').click();
  await expect(page.getByTestId('ds-answer')).toContainText('2 blocks of tasks that need each other.');

  // Mistakes keep the last answer.
  await page.getByTestId('ds-tasks').fill('A: Z\nB:');
  await expect(page.getByTestId('ds-error')).toHaveText('A needs "Z", but there is no such task. Showing the last answer that worked.');
  await expect(page.getByTestId('ds-answer')).toContainText('Gearbox');
  await page.getByTestId('ds-tasks').fill('A: B\nB:');
  await expect(page.getByTestId('ds-error')).toHaveCount(0);
  await expect(page.getByTestId('ds-answer')).toHaveText('New order: B, A. Feedback marks: 1 before, 0 now. No tasks need each other in a circle.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=dsm&seed=7');
  const set = practiceSet(7, 5, ['dsm']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Design structure matrix');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
