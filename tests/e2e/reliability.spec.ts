import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The reliability lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('reliability lab: one unit, series and parallel systems, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('mtbf');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 141');
  await page.getByTestId('lab-reliability').click();
  await expect(page).toHaveURL(/\/lab\/reliability$/);

  await expect(page.getByTestId('rel-answer')).toHaveText('Availability = 99.01% (about 86.73 h down a year)');
  await expect(page.getByTestId('rel-line-avail')).toHaveText('Availability of one unit: A = MTBF/(MTBF + MTTR) = 1000/(1000 + 10) = 99.01%');
  await expect(page.getByTestId('rel-line-rate')).toHaveText('Failure rate: λ = 1/MTBF = 0.001 failures an hour');
  await expect(page.getByTestId('rel-line-mission')).toHaveText('Reliability of one unit over 100 h: R = e^(−λt) = e^(−0.1) = 0.9048, so the chance of at least one failure is 9.516%');
  // One unit has no arrangement to choose.
  await expect(page.getByTestId('rel-layout-series')).toHaveCount(0);
  await expect(page.getByTestId('rel-line-system')).toHaveCount(0);
  await both(page, '/lab/reliability one unit', findings);

  await page.getByTestId('rel-example-1').click();
  await expect(page.getByTestId('rel-answer')).toHaveText('System availability = 97.06% (about 257.6 h down a year)');
  await expect(page.getByTestId('rel-line-system')).toHaveText('3 units in series, all needed: A(system) = A^3 = 97.06%');
  await expect(page.getByTestId('rel-line-sysmission')).toHaveText('System reliability over 100 h: R(system) = R^3 = 0.7408');
  // The same three units in parallel.
  await page.getByTestId('rel-layout-parallel').click();
  await expect(page.getByTestId('rel-line-system')).toContainText('3 units in parallel, one is enough: A(system) = 1 − (1 − A)^3 =');
  await page.getByTestId('rel-example-2').click();
  await expect(page.getByTestId('rel-answer')).toHaveText('System availability = 99.9902% (about 0.8587 h down a year)');
  await expect(page.getByTestId('rel-line-sysmission')).toHaveText('System reliability over 100 h with no repair: R(system) = 1 − (1 − R)^2 = 0.9909');
  await both(page, '/lab/reliability parallel', findings);
  await page.getByTestId('rel-example-3').click();
  await expect(page.getByTestId('rel-answer')).toHaveText('System availability = 99.9937% (about 0.5518 h down a year)');
  await expect(page.getByTestId('rel-line-mission')).toHaveCount(0);

  // Mistakes keep the last answer.
  await page.getByTestId('rel-units').fill('21');
  await expect(page.getByTestId('rel-error')).toContainText('Number of units must be from 1 to 20.');
  await expect(page.getByTestId('rel-answer')).toHaveText('System availability = 99.9937% (about 0.5518 h down a year)');
  await page.getByTestId('rel-units').fill('2');
  await page.getByTestId('rel-mttr').fill('abc');
  await expect(page.getByTestId('rel-error')).toContainText('MTTR: "abc" is not a positive number.');
  await page.getByTestId('rel-mttr').fill('4');
  await expect(page.getByTestId('rel-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=availability&seed=7');
  const set = practiceSet(7, 5, ['availability']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Availability from MTBF and MTTR');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
