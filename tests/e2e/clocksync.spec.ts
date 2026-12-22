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

test('Clock synchronisation lab: Cristian, NTP, Berkeley, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('berkeley');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 553');
  await page.getByTestId('lab-clock').click();
  await expect(page).toHaveURL(/\/lab\/clocksync$/);

  await expect(page.getByTestId('cs-answer')).toHaveText('Set the client’s clock to 5010 ms, a change of +3990 ms, correct to within ±10 ms.');
  await both(page, '/lab/clocksync Cristian', findings);
  await page.getByTestId('cs-example-1').click();
  await expect(page.getByTestId('cs-line').last()).toHaveText('The reply really took between 15 and 25 ms, so the error is at most 20 − 15 = 5 ms either way.');

  await page.getByTestId('cs-example-2').click();
  await expect(page.getByTestId('cs-answer')).toHaveText('The server’s clock is 55 ms ahead of the client’s, correct to within ±10 ms. The network delay is 20 ms.');
  await both(page, '/lab/clocksync NTP', findings);

  await page.getByTestId('cs-example-3').click();
  await expect(page.getByTestId('cs-answer')).toHaveText('The clocks agree on 3:05.');
  await page.getByTestId('cs-example-4').click();
  await expect(page.getByTestId('cs-answer')).toHaveText('The clocks agree on 3:05, ignoring D.');
  await both(page, '/lab/clocksync Berkeley', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('cs-clocks').fill('A 3:00\nB 3:75');
  await expect(page.getByTestId('cs-error')).toHaveText('“B 3:75” should be a name and a time, like A 3:00. Showing the last answer that worked.');
  await expect(page.getByTestId('cs-answer')).toHaveText('The clocks agree on 3:05, ignoring D.');
  await page.getByTestId('cs-clocks').fill('A 3:00\nB 3:01');
  await expect(page.getByTestId('cs-error')).toHaveCount(0);
  await expect(page.getByTestId('cs-answer')).toHaveText('The clocks agree on 3:00:30.');
  await page.getByTestId('cs-mode-ntp').click();
  await page.getByTestId('cs-t3').fill('160');
  await expect(page.getByTestId('cs-error')).toHaveText('The server cannot reply (T3) before the request arrives (T2). Showing the last answer that worked.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=clocksync&seed=7');
  const set = practiceSet(7, 5, ['clocksync']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Clock synchronisation');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
