import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The risk exposure lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Risk exposure lab: risk table, cutoff, leverage, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('exposure');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 281');
  await page.getByTestId('lab-risk').click();
  await expect(page).toHaveURL(/\/lab\/riskexp$/);

  await expect(page.getByTestId('rx-answer')).toHaveText('Total exposure 44160: the top 3 of 5 risks (Reuse shortfall, Staff turnover, Unclear requirements) carry 93.21% of it.');
  await expect(page.getByTestId('rx-line').nth(0)).toHaveText('Reuse shortfall: RE = 0.8 × 25200 = 20160 (45.65% of the total)');
  await expect(page.getByTestId('rx-line').nth(7)).toHaveText('Unclear requirements: RRL = (9000 − 3600) ÷ 4000 = 1.35, worth doing (saves more than it costs)');
  await expect(page.getByTestId('rx-table')).toContainText('Unclear requirements');
  await both(page, '/lab/riskexp five risks', findings);

  await page.getByTestId('rx-example-1').click();
  await expect(page.getByTestId('rx-answer')).toHaveText('Total exposure 800: the top 1 of 2 risks (Data loss) carry 50% of it.');
  await expect(page.getByTestId('rx-line').nth(4)).toHaveText('Data loss: RRL = (400 − 300) ÷ 200 = 0.5, costs more than it saves');
  await expect(page.getByTestId('rx-line').nth(5)).toHaveText('Vendor delay: RRL = (400 − 200) ÷ 200 = 1, breaks even');
  await page.getByTestId('rx-example-3').click();
  await expect(page.getByTestId('rx-answer')).toHaveText('Total exposure 14300: the top 3 of 6 risks (Scope creep, Security bug, Bad estimate) carry 72.03% of it.');
  await both(page, '/lab/riskexp many risks', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('rx-example-0').click();
  await page.getByTestId('rx-cutoff').fill('0');
  await expect(page.getByTestId('rx-error')).toHaveText('The cutoff must be a percentage above 0 and at most 100. Showing the last answer that worked.');
  await expect(page.getByTestId('rx-answer')).toHaveText('Total exposure 44160: the top 3 of 5 risks (Reuse shortfall, Staff turnover, Unclear requirements) carry 93.21% of it.');
  await page.getByTestId('rx-cutoff').fill('95');
  await expect(page.getByTestId('rx-error')).toHaveCount(0);
  await expect(page.getByTestId('rx-answer')).toHaveText('Total exposure 44160: the top 4 of 5 risks (Reuse shortfall, Staff turnover, Unclear requirements, Late hardware) carry 96.6% of it.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=risk&seed=7');
  const set = practiceSet(7, 5, ['risk']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Risk exposure and leverage');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
