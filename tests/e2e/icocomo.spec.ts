import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The intermediate COCOMO lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('intermediate COCOMO lab: cost drivers, EAF, schedule, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('cost drivers');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 581');
  await page.getByTestId('lab-intermediate').click();
  await expect(page).toHaveURL(/\/lab\/icocomo$/);

  const lines = page.getByTestId('ic-line');
  await expect(page.getByTestId('ic-answer')).toHaveText('Effort 67.59 person-months over 9.627 months (EAF 1.523)');
  await expect(lines.nth(0)).toHaveText('Nominal effort (embedded): E_nom = 2.8 × 10^1.2 = 44.38 person-months');
  await expect(lines.nth(1)).toHaveText('EAF = RELY VH 1.4 × CPLX H 1.15 × ACAP H 0.86 × TOOL L 1.1 = 1.523');
  await both(page, '/lab/icocomo embedded', findings);

  await page.getByTestId('ic-CPLX-XH').click();
  await expect(page.getByTestId('ic-answer')).toHaveText('Effort 96.98 person-months over 10.81 months (EAF 2.185)');
  await page.getByTestId('ic-example-1').click();
  await expect(page.getByTestId('ic-answer')).toHaveText('Effort 121.8 person-months over 15.5 months (EAF 1)');
  await expect(lines.nth(1)).toHaveText('EAF = 1: every cost driver is nominal.');
  await page.getByTestId('ic-example-2').click();
  await expect(page.getByTestId('ic-answer')).toHaveText('Effort 89.84 person-months over 12.07 months (EAF 0.3745)');
  await expect(lines.nth(4)).toHaveText('Average staff: E/D = 89.84/12.07 = 7.444 people; productivity 50000 lines/89.84 PM = 556.6 lines per person-month');
  await both(page, '/lab/icocomo strong team', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ic-kloc').fill('0');
  await expect(page.getByTestId('ic-error')).toContainText('The size must be more than 0 KLOC.');
  await expect(page.getByTestId('ic-answer')).toHaveText('Effort 89.84 person-months over 12.07 months (EAF 0.3745)');
  await page.getByTestId('ic-kloc').fill('fifty');
  await expect(page.getByTestId('ic-error')).toContainText('"fifty" is not a number (the size in KLOC).');
  await page.getByTestId('ic-kloc').fill('32');
  await page.getByTestId('ic-mode-organic').click();
  await page.getByTestId('ic-example-1').click();
  await expect(page.getByTestId('ic-error')).toHaveCount(0);
  await expect(page.getByTestId('ic-answer')).toHaveText('Effort 121.8 person-months over 15.5 months (EAF 1)');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=icocomo&seed=7');
  const set = practiceSet(7, 5, ['icocomo']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Intermediate COCOMO');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
