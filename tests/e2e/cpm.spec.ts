import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The critical path lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('critical path lab: CPM floats, two critical paths, PERT deadline chance, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('critical path');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 139');
  await page.getByTestId('lab-critical').click();
  await expect(page).toHaveURL(/\/lab\/cpm$/);

  await expect(page.getByTestId('cpm-answer')).toHaveText('Project duration: 10');
  await expect(page.getByTestId('cpm-path')).toHaveText('Critical path: A → D → F. 3 + 5 + 2 = 10.');
  await expect(page.getByTestId('cpm-variance')).toHaveCount(0);
  await expect(page.getByTestId('cpm-te-0')).toHaveCount(0);
  await expect(page.getByTestId('cpm-table')).toContainText('Float');
  await both(page, '/lab/cpm six activities', findings);

  await page.getByTestId('cpm-example-1').click();
  await expect(page.getByTestId('cpm-answer')).toHaveText('Project duration: 9');
  await expect(page.getByTestId('cpm-path')).toHaveText('Critical paths: A → B → D; A → C → D. 2 + 3 + 4 = 9.');

  await page.getByTestId('cpm-example-2').click();
  await expect(page.getByTestId('cpm-answer')).toHaveText('Expected project time: 13');
  await expect(page.getByTestId('cpm-path')).toHaveText('Critical path: A → B → D. 2 + 5 + 6 = 13.');
  await expect(page.getByTestId('cpm-variance')).toHaveText('Variance along A → B → D = 0.111 + 1 + 1 = 2.111, so σ = 1.453.');
  await expect(page.getByTestId('cpm-chance')).toHaveText('z = (deadline − expected time)/σ = (15 − 13)/1.453 = 1.376, so the chance of finishing by 15 is Φ(1.376) = 91.57%.');
  await expect(page.getByTestId('cpm-te-1')).toHaveText('B: te = (a + 4m + b)/6 = (2 + 4 × 5 + 8)/6 = 5; variance = ((b − a)/6)² = 1');
  await both(page, '/lab/cpm pert', findings);
  await page.getByTestId('cpm-deadline').fill('13');
  await expect(page.getByTestId('cpm-chance')).toContainText('Φ(0) = 50.00%.');
  await page.getByTestId('cpm-deadline').fill('soon');
  await expect(page.getByTestId('cpm-deadline-error')).toHaveText('Type the deadline as a number, like 15, or leave it empty.');
  await expect(page.getByTestId('cpm-chance')).toHaveCount(0);
  await page.getByTestId('cpm-deadline').fill('16');
  await expect(page.getByTestId('cpm-chance')).toContainText('= 98.05%.');

  // A deadline without three estimates is explained, not silently ignored.
  await page.getByTestId('cpm-text').fill('A 3\nB 4 A');
  await expect(page.getByTestId('cpm-answer')).toHaveText('Project duration: 7');
  await expect(page.getByTestId('cpm-deadline-error')).toHaveText('A deadline chance needs three estimates for each activity, like 2-4-6.');
  await page.getByTestId('cpm-text').fill('A 2-2-2\nB 3-3-3 A');
  await expect(page.getByTestId('cpm-deadline-error')).toContainText('there is no spread');

  await page.getByTestId('cpm-example-3').click();
  await expect(page.getByTestId('cpm-answer')).toHaveText('Project duration: 36');
  await expect(page.getByTestId('cpm-path')).toHaveText('Critical path: Spec → Design → Backend → Testing → Release. 5 + 8 + 15 + 6 + 2 = 36.');
  await expect(page.getByTestId('cpm-table')).toContainText('TestPlan');
  await expect(page.getByTestId('cpm-table')).toContainText('19');

  // Mistakes keep the last answer.
  await page.getByTestId('cpm-text').fill('A 3 B\nB 2 A');
  await expect(page.getByTestId('cpm-error')).toContainText('These activities wait for each other in a loop, so none of them can ever start: A, B.');
  await expect(page.getByTestId('cpm-answer')).toHaveText('Project duration: 36');
  await page.getByTestId('cpm-text').fill('A 3 Z');
  await expect(page.getByTestId('cpm-error')).toContainText('Activity A follows Z, but there is no activity called Z.');
  await page.getByTestId('cpm-text').fill('A 1-2-3\nB 4 A');
  await expect(page.getByTestId('cpm-error')).toContainText('Give three estimates for every activity or for none');
  await page.getByTestId('cpm-text').fill('A 3-2-1');
  await expect(page.getByTestId('cpm-error')).toContainText('write the three estimates in order');
  await page.getByTestId('cpm-text').fill('');
  await expect(page.getByTestId('cpm-error')).toContainText('Type one activity per line');
  await both(page, '/lab/cpm error', findings);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=cpm&seed=7');
  const set = practiceSet(7, 5, ['cpm']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Critical path and float');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
