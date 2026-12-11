import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The earned value lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('earned value lab: late, early, on plan and nothing earned, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('earned value');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 127');
  await page.getByTestId('lab-earned').click();
  await expect(page).toHaveURL(/\/lab\/evm$/);

  await expect(page.getByTestId('evm-answer')).toHaveText('SPI = 0.8, CPI = 0.8889: behind schedule, over budget');
  await expect(page.getByTestId('evm-line-pv')).toHaveText('Planned value: PV = planned % × BAC = 50% × 100,000 = 50,000');
  await expect(page.getByTestId('evm-line-sv')).toHaveText('Schedule variance: SV = EV − PV = 40,000 − 50,000 = −10,000, so the project is behind schedule.');
  await expect(page.getByTestId('evm-line-cpi')).toHaveText('Cost performance index: CPI = EV/AC = 40,000/45,000 = 0.8889: each unit of money spent earns 0.8889 of planned work.');
  await expect(page.getByTestId('evm-line-eac')).toHaveText('Estimate at completion, if spending continues at this rate: EAC = BAC/CPI = 100,000/0.8889 = 112,500');
  await expect(page.getByTestId('evm-line-vac')).toHaveText('Variance at completion: VAC = BAC − EAC = 100,000 − 112,500 = −12,500 (an overrun)');
  await both(page, '/lab/evm late', findings);

  await page.getByTestId('evm-example-1').click();
  await expect(page.getByTestId('evm-answer')).toHaveText('SPI = 1.167, CPI = 1.167: ahead of schedule, under budget');
  await expect(page.getByTestId('evm-line-vac')).toContainText('= 28,571 (a saving)');
  await page.getByTestId('evm-example-2').click();
  await expect(page.getByTestId('evm-answer')).toHaveText('SPI = 1, CPI = 1: on schedule, on budget');
  await page.getByTestId('evm-example-3').click();
  await expect(page.getByTestId('evm-answer')).toHaveText('SPI = 0, CPI = 0: behind schedule, over budget');
  await expect(page.getByTestId('evm-line-eac')).toHaveText('No work has been earned yet, so CPI is 0 and the cost at completion cannot be forecast from it.');
  await expect(page.getByTestId('evm-line-vac')).toHaveCount(0);
  await both(page, '/lab/evm nothing earned', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('evm-done').fill('140');
  await expect(page.getByTestId('evm-error')).toContainText('Actual progress cannot be more than 100%.');
  await expect(page.getByTestId('evm-answer')).toHaveText('SPI = 0, CPI = 0: behind schedule, over budget');
  await page.getByTestId('evm-done').fill('30');
  await expect(page.getByTestId('evm-error')).toHaveCount(0);
  await expect(page.getByTestId('evm-answer')).toHaveText('SPI = 1.5, CPI = 3: ahead of schedule, under budget');
  await page.getByTestId('evm-bac').fill('abc');
  await expect(page.getByTestId('evm-error')).toContainText('Budget: "abc" is not a number of 0 or more.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=evm&seed=7');
  const set = practiceSet(7, 5, ['evm']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Earned value analysis');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
