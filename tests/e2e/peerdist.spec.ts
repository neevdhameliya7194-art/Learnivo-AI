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

test('Peer-to-peer lab: both times, free riders, limits, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('bittorrent');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 579');
  await page.getByTestId('lab-peer-to-peer').click();
  await expect(page).toHaveURL(/\/lab\/peerdist$/);

  await expect(page.getByTestId('pd-answer')).toHaveText('The server alone needs 2.222 h. With sharing it takes 12.12 min, 11 times faster.');
  await both(page, '/lab/peerdist course video', findings);

  await page.getByTestId('pd-example-1').click();
  await expect(page.getByTestId('pd-answer')).toHaveText('The server alone needs 2.222 h. With sharing it takes 44.44 min, 3 times faster.');
  await page.getByTestId('pd-example-2').click();
  await expect(page.getByTestId('pd-line').nth(5)).toContainText('Here the slowest computer cannot take the file in any faster.');
  await expect(page.getByTestId('pd-answer')).toHaveText('Both ways need 33.33 min. Sharing does not help here.');
  await page.getByTestId('pd-example-3').click();
  await expect(page.getByTestId('pd-line').nth(5)).toContainText('Here the server must send every bit out at least once.');
  await both(page, '/lab/peerdist weak server', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('pd-peers').fill('0');
  await expect(page.getByTestId('pd-error')).toHaveText('The number of computers must be a whole number from 1 to 100000. Showing the last answer that worked.');
  await expect(page.getByTestId('pd-answer')).toContainText('500 times faster');
  await page.getByTestId('pd-peers').fill('1');
  await expect(page.getByTestId('pd-error')).toHaveCount(0);
  await expect(page.getByTestId('pd-answer')).toHaveText('Both ways need 66.67 min. Sharing does not help here.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=peerdist&seed=7');
  const set = practiceSet(7, 5, ['peerdist']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Peer-to-peer file sharing');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
