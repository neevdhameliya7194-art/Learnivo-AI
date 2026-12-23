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

test('Cost of delay lab: four orders, swaps, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('wsjf');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 588');
  await page.getByTestId('lab-cost').click();
  await expect(page).toHaveURL(/\/lab\/delaycost$/);

  await expect(page.getByTestId('dc-answer')).toHaveText('Report, Search, Payment: the delay costs 202 in all. The best order, Payment, Search, Report, costs 40.');
  await expect(page.getByTestId('dc-line').nth(3)).toHaveText('Swap Report and Search: Report waits 3 weeks longer (+3) and Search is ready 10 weeks sooner (−40). That saves 37.');
  await both(page, '/lab/delaycost typed', findings);
  await page.getByTestId('dc-rule-wsjf').click();
  await expect(page.getByTestId('dc-answer')).toHaveText('Payment, Search, Report: the delay costs 40 in all. No order costs less.');
  await expect(page.getByTestId('dc-line').nth(3)).toHaveText('Swapping any two neighbours saves nothing, so no order is cheaper.');
  await page.getByTestId('dc-example-2').click();
  await expect(page.getByTestId('dc-answer')).toHaveText('Offline, Login, Alerts, Export, Themes: the delay costs 275 in all. The best order, Export, Login, Offline, Alerts, Themes, costs 222.');
  await expect(page.getByTestId('dc-table')).toContainText('Shortest first');
  await both(page, '/lab/delaycost backlog', findings);
  await page.getByTestId('dc-example-3').click();
  await expect(page.getByTestId('dc-answer')).toHaveText('Tiny, Good, Long: the delay costs 158 in all. The best order, Good, Long, Tiny, costs 140.');

  // Mistakes keep the last answer.
  await page.getByTestId('dc-text').fill('Long 9 9\nTiny 1');
  await expect(page.getByTestId('dc-error')).toHaveText('"Tiny 1" is not a job. Write a name, the cost of delay for each week and the weeks of work, such as Login 8 2. Showing the last answer that worked.');
  await expect(page.getByTestId('dc-answer')).toContainText('Tiny, Good, Long: the delay costs 158');
  await page.getByTestId('dc-text').fill('Long 9 9\nTiny 1 2');
  await expect(page.getByTestId('dc-error')).toHaveCount(0);
  await expect(page.getByTestId('dc-answer')).toHaveText('Tiny, Long: the delay costs 101 in all. The best order, Long, Tiny, costs 92.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=delaycost&seed=7');
  const set = practiceSet(7, 5, ['delaycost']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Cost of delay and WSJF');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
