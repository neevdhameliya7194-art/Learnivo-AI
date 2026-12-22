import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The transmission line lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('transmission line lab: short, nominal-π and nominal-T, leading load, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('ferranti');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 516');
  await page.getByTestId('lab-transmission').click();
  await expect(page).toHaveURL(/\/lab\/txline$/);

  await expect(page.getByTestId('tl-answer')).toHaveText('Short line: Vs = 39.37 kV (line), Is = 218.7 A at pf 0.7187 lagging; regulation 19.3%, efficiency 93.31% (loss 0.7174 MW).');
  await expect(page.getByTestId('tl-b')).toHaveCount(0);
  await both(page, '/lab/txline short', findings);

  await page.getByTestId('tl-example-1').click();
  await expect(page.getByTestId('tl-answer')).toHaveText('Nominal-π: Vs = 153.9 kV (line), Is = 257.5 A at pf 0.7901 lagging; regulation 17.59%, efficiency 92.16% (loss 4.256 MW).');
  await expect(page.getByTestId('tl-abcd')).toContainText('0.9918 + j0.00315');
  await expect(page.getByTestId('tl-check')).toHaveText('Check: AD − BC = 1 + j0.');
  await both(page, '/lab/txline pi', findings);

  await page.getByTestId('tl-model-tee').click();
  await expect(page.getByTestId('tl-answer')).toHaveText('Nominal-T: Vs = 153.8 kV (line), Is = 257.5 A at pf 0.7904 lagging; regulation 17.5%, efficiency 92.2% (loss 4.231 MW).');

  await page.getByTestId('tl-example-3').click();
  await expect(page.getByTestId('tl-answer')).toHaveText('Nominal-π: Vs = 208.3 kV (line), Is = 322.1 A at pf 0.8975 leading; regulation −3.163%, efficiency 95.89% (loss 4.29 MW).');
  await page.getByTestId('tl-lag').click();
  await expect(page.getByTestId('tl-answer')).toContainText('lagging');

  // Mistakes keep the last answer.
  await page.getByTestId('tl-example-1').click();
  await page.getByTestId('tl-pf').fill('1.5');
  await expect(page.getByTestId('tl-error')).toHaveText('The power factor is a decimal from 0.1 to 1. Showing the last answer that worked.');
  await expect(page.getByTestId('tl-answer')).toContainText('Vs = 153.9 kV');
  await page.getByTestId('tl-pf').fill('0.8');
  await expect(page.getByTestId('tl-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=txline&seed=7');
  const set = practiceSet(7, 5, ['txline']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Transmission line performance');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
