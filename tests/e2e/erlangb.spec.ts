import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Erlang B lab: lost calls, lines needed, joined groups, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('telephone trunks');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 798');
  await page.getByTestId('lab-erlang').click();
  await expect(page).toHaveURL(/\/lab\/erlangb$/);

  await expect(page.getByTestId('eb-answer')).toHaveText('11.01% of calls are lost with 5 lines. For at most 2% you need 8 lines.');
  await expect(page.getByTestId('eb-carried')).toHaveText('Carried: 3 × (1 − 0.1101) = 2.67 erlangs. About 6.603 calls an hour are lost.');
  await expect(page.getByTestId('eb-use')).toHaveText('Each line is busy 53.4% of the time on average. The last line adds only 0.2882 erlangs.');
  await both(page, '/lab/erlangb office', findings);
  await page.getByTestId('eb-example-1').click();
  await expect(page.getByTestId('eb-answer')).toHaveText('3.65% of calls are lost with 15 lines. For at most 2% you need 17 lines.');
  await both(page, '/lab/erlangb cell', findings);
  await page.getByTestId('eb-example-2').click();
  await expect(page.getByTestId('eb-answer')).toHaveText('4.314% of calls are lost with 10 lines. For at most 2% you need 12 lines.');
  // Mistakes keep the last answer.
  await page.getByTestId('eb-lines').fill('0');
  await expect(page.getByTestId('eb-error')).toHaveText('The number of lines is a whole number from 1 to 150. Showing the last answer that worked.');
  await expect(page.getByTestId('eb-answer')).toContainText('4.314%');
  await page.getByTestId('eb-lines').fill('12');
  await expect(page.getByTestId('eb-error')).toHaveCount(0);
  await expect(page.getByTestId('eb-answer')).toContainText('That is the fewest lines for at most 2%.');
  await both(page, '/lab/erlangb twelve lines', findings);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=erlangb&seed=7');
  const set = practiceSet(7, 5, ['erlangb']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Erlang B and lost calls');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
