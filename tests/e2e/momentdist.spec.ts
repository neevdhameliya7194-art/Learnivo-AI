import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The moment distribution lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Moment distribution lab: FEMs, distribution, support moments, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('hardy cross');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 463');
  await page.getByTestId('lab-moment').click();
  await expect(page).toHaveURL(/\/lab\/momentdist$/);

  await expect(page.getByTestId('md-answer')).toHaveText('Bending moment at the supports: A −64.62, B −50.77, C 0 kN·m (hogging is −). The largest sagging moment is 32.44 kN·m, 3.115 m from A.');
  await expect(page.getByTestId('md-reactions')).toHaveText('Reactions: A 62.31, B 90.38, C 7.308 kN. Converged after 27 cycles.');
  await expect(page.getByTestId('md-table')).toContainText('−60.00');
  await expect(page.getByTestId('md-table')).toContainText('−30.00');
  await expect(page.getByTestId('md-table')).toContainText('−64.62');
  await both(page, '/lab/momentdist two spans', findings);

  await page.getByTestId('md-example-1').click();
  await expect(page.getByTestId('md-answer')).toHaveText('Bending moment at the supports: A 0, B −25, C 0 kN·m (hogging is −). The largest sagging moment is 14.06 kN·m, 1.875 m from A.');
  await expect(page.getByTestId('md-reactions')).toHaveText('Reactions: A 15, B 50, C 15 kN. Converged after 2 cycles.');
  await page.getByTestId('md-example-2').click();
  await expect(page.getByTestId('md-answer')).toHaveText('Bending moment at the supports: A −10.25, B −39.5, C −39.5, D −10.25 kN·m (hogging is −). The largest sagging moment is 50.5 kN·m, 3 m from B.');
  await both(page, '/lab/momentdist three spans', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('md-spans').fill('6 1 10');
  await expect(page.getByTestId('md-error')).toHaveText('Span 1 needs four numbers: length L, relative I, UDL w and midspan load P. Showing the last answer that worked.');
  await expect(page.getByTestId('md-answer')).toContainText('B −39.5, C −39.5');
  await page.getByTestId('md-right-pinned').click();
  await page.getByTestId('md-spans').fill('8 1 12 0');
  await expect(page.getByTestId('md-error')).toHaveCount(0);
  await expect(page.getByTestId('md-answer')).toHaveText('Bending moment at the supports: A −96, B 0 kN·m (hogging is −). The largest sagging moment is 54 kN·m, 5 m from A.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=momentdist&seed=7');
  const set = practiceSet(7, 5, ['momentdist']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Moment distribution');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
