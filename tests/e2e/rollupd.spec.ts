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

test('Rolling update lab: waves, a broken version, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('maxsurge');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 831');
  await page.getByTestId('lab-deploying').click();
  await expect(page).toHaveURL(/\/lab\/rollupd$/);

  await expect(page.getByTestId('rlu-answer')).toHaveText('The update takes 120 s in 4 waves. At least 4 pods serve all the time, enough for the traffic.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Start 1 new pod. 4 serving, 5 in all.');
  await expect(page.getByTestId('rlu-now')).toHaveText('At 0 s: 4 serving');
  await both(page, '/lab/rollupd one extra', findings);
  await page.getByTestId('rlu-example-1').click();
  await expect(page.getByTestId('rlu-answer')).toHaveText('The update takes 60 s in 2 waves. At least 7 pods serve all the time, too few for the traffic, which needs 8.');
  await expect(page.getByTestId('rlu-waves')).toHaveText('Each wave replaces 2 + 3 = 5: 10 ÷ 5, rounded up, is 2. Time: 2 × 30 = 60 s.');
  await page.getByTestId('rlu-broken').click();
  await expect(page.getByTestId('rlu-answer')).toHaveText('The update stops by itself. 7 old pods keep serving, too few for the traffic, which needs 8.');
  await page.getByTestId('rlu-example-3').click();
  await expect(page.getByTestId('rlu-answer')).toHaveText('The update takes 30 s in 1 wave. For a while no pod serves at all, so users see errors.');
  // Mistakes keep the last answer.
  await page.getByTestId('rlu-unavailable').fill('0');
  await expect(page.getByTestId('rlu-error')).toHaveText('maxSurge and maxUnavailable cannot both be 0: no pod could ever be replaced. Showing the last answer that worked.');
  await expect(page.getByTestId('rlu-answer')).toHaveText('The update takes 30 s in 1 wave. For a while no pod serves at all, so users see errors.');
  await page.getByTestId('rlu-example-1').click();
  await expect(page.getByTestId('rlu-error')).toHaveCount(0);
  await page.getByTestId('lab-next').click();
  await both(page, '/lab/rollupd faster', findings);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=rollupd&seed=7');
  const set = practiceSet(7, 5, ['rollupd']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Rolling updates');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
