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

test('Siphon lab: speed, crest pressure, losses, a siphon that fails, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('siphon');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 571');
  await page.getByTestId('lab-siphon').click();
  await expect(page).toHaveURL(/\/lab\/siphon$/);

  await expect(page.getByTestId('si-answer')).toHaveText('The siphon delivers 15.06 litres a second at 7.672 m/s. The pressure at the crest is 52.25 kPa absolute.');
  await expect(page.getByTestId('si-line').nth(4)).toHaveText('With this outlet, the crest can be at most 7.088 m above the surface.');
  await both(page, '/lab/siphon tank', findings);
  await page.getByTestId('si-example-1').click();
  await expect(page.getByTestId('si-line').nth(1)).toHaveText('v = √(2g × 3 ÷ 5) = 3.431 m/s, and Q = πd²/4 × v = 6.737 litres a second.');
  await page.getByTestId('si-example-2').click();
  await expect(page.getByTestId('si-answer')).toHaveText('This siphon does not work. The crest would need −16.42 kPa absolute, and the liquid boils at 2.34 kPa.');
  await both(page, '/lab/siphon fails', findings);
  await page.getByTestId('si-example-3').click();
  await expect(page.getByTestId('si-answer')).toContainText('The pressure at the crest is 11.97 kPa absolute.');
  await both(page, '/lab/siphon hills', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('si-drop').fill('0');
  await expect(page.getByTestId('si-error')).toHaveText('The outlet must be below the surface, by up to 100 m. Otherwise nothing flows. Showing the last answer that worked.');
  await expect(page.getByTestId('si-answer')).toContainText('11.97 kPa');
  await page.getByTestId('si-drop').fill('1');
  await expect(page.getByTestId('si-error')).toHaveCount(0);
  await expect(page.getByTestId('si-answer')).toContainText('at 2.801 m/s');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=siphon&seed=7');
  const set = practiceSet(7, 5, ['siphon']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Siphon');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
