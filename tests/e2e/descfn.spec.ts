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

test('Describing function lab: relay, dead zone, saturation, simulation, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('describing');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 815');
  await page.getByTestId('lab-describing').click();
  await expect(page).toHaveURL(/\/lab\/descfn$/);

  await expect(page.getByTestId('df-answer')).toHaveText('The loop is expected to swing for ever with amplitude 4.244 at 1.414 rad/s.');
  await expect(page.getByTestId('df-sim')).toHaveText('In the simulation it swings with amplitude 4.41 at 1.38 rad/s after 20 periods.');
  await both(page, '/lab/descfn relay', findings);
  await page.getByTestId('df-example-1').click();
  await expect(page.getByTestId('df-answer')).toHaveText('The loop is expected to swing for ever with amplitude 2.291 at 1.414 rad/s. Swings smaller than 1.111 die out.');
  await expect(page.getByTestId('df-sim')).toContainText('amplitude 2.32 at 1.41 rad/s');
  await expect(page.getByTestId('df-table')).toContainText('1.111');
  await both(page, '/lab/descfn dead zone', findings);
  await page.getByTestId('df-example-2').click();
  await expect(page.getByTestId('df-sim')).toHaveText('In the simulation the swing dies out and the output rests at −0.827, inside the dead zone.');
  await page.getByTestId('df-example-3').click();
  await expect(page.getByTestId('df-answer')).toContainText('amplitude 2.475');
  await page.getByTestId('df-k').fill('2');
  await expect(page.getByTestId('df-answer')).toHaveText('No limit cycle is expected: swings die out.');

  // Mistakes keep the last answer.
  await page.getByTestId('df-t1').fill('0');
  await expect(page.getByTestId('df-error')).toHaveText('The time constants must be 0.001 to 100 s. Showing the last answer that worked.');
  await expect(page.getByTestId('df-answer')).toContainText('No limit cycle');
  await page.getByTestId('df-t1').fill('1');
  await expect(page.getByTestId('df-error')).toHaveCount(0);
  await page.getByTestId('df-relay').click();
  await expect(page.getByTestId('df-answer')).toContainText('The loop is expected to swing for ever');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=descfn&seed=7');
  const set = practiceSet(7, 5, ['descfn']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Describing function');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
