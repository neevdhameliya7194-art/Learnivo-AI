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

test('Circuit breaker lab: open, half-open, closed, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('half-open');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 790');
  await page.getByTestId('lab-circuit').click();
  await expect(page).toHaveURL(/\/lab\/circbreak$/);

  await expect(page.getByTestId('cb-answer')).toHaveText('8 calls worked, 4 failed slowly and 8 were refused at once. Callers waited 40 s for timeouts instead of 100 s without a breaker.');
  await expect(page.getByTestId('lab-note')).toHaveText('Second 0. Closed: the call goes through and works.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('cb-saved')).toHaveText('The breaker opened 2 times and saved 60 s of waiting for timeouts.');
  await expect(page.getByTestId('cb-missed')).toContainText('2 calls were refused although the service was already up.');
  await both(page, '/lab/circbreak outage', findings);
  await page.getByTestId('cb-example-1').click();
  await expect(page.getByTestId('cb-missed')).toHaveText('No call was refused while the service was up.');
  await page.getByTestId('cb-example-2').click();
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/circbreak unsteady', findings);
  await page.getByTestId('cb-example-3').click();
  await expect(page.getByTestId('cb-missed')).toContainText('11 calls were refused');
  await both(page, '/lab/circbreak long rest at the start', findings);
  // Mistakes keep the last answer.
  await page.getByTestId('cb-pattern').fill('UXD');
  await expect(page.getByTestId('cb-error')).toHaveText('"X" is not U (up) or D (down). Showing the last answer that worked.');
  await expect(page.getByTestId('cb-answer')).toContainText('6 calls worked');
  await page.getByTestId('cb-pattern').fill('DDDU');
  await expect(page.getByTestId('cb-error')).toHaveCount(0);
  await expect(page.getByTestId('cb-answer')).toHaveText('0 calls worked, 3 failed slowly and 1 was refused at once. Callers waited 30 s for timeouts instead of 30 s without a breaker.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=circbreak&seed=7');
  const set = practiceSet(7, 5, ['circbreak']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Circuit breaker pattern');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
