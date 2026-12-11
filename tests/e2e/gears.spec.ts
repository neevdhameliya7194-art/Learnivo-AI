import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The gear train lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Gear train lab: compound trains, idlers, losses, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('gear');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 150');
  await page.getByTestId('lab-gear').click();
  await expect(page).toHaveURL(/\/lab\/gears$/);

  await expect(page.getByTestId('gt-answer')).toHaveText('Output 166.7 rpm clockwise, 90 N·m; speed ratio 9 : 1.');
  await expect(page.getByTestId('gt-line').nth(0)).toHaveText('Train value = product of (driver ÷ driven) = 20/60 × 15/45 = 0.1111, so the speed ratio is 9 : 1 (a reduction)');
  await expect(page.getByTestId('gt-shafts')).toContainText('60 + 15');
  await both(page, '/lab/gears compound', findings);

  await page.getByTestId('gt-example-1').click();
  await expect(page.getByTestId('gt-answer')).toHaveText('Output 300 rpm clockwise, 15 N·m; speed ratio 3 : 1.');
  await expect(page.getByTestId('gt-line').nth(3)).toHaveText('Shaft 2 carries an idler: it changes the direction but not the train value');
  await page.getByTestId('gt-example-2').click();
  await expect(page.getByTestId('gt-answer')).toHaveText('Output 96 rpm anticlockwise, 169.4 N·m; speed ratio 15 : 1.');
  await expect(page.getByTestId('gt-line').nth(5)).toHaveText('Power in = 2πNT ÷ 60 = 1.81 kW; power out = 1.703 kW (94.12% overall)');
  await both(page, '/lab/gears three stages', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('gt-pairs').fill('18 54');
  await expect(page.getByTestId('gt-error')).toContainText('"18 54" should be two tooth counts joined by a dash, such as 20-40.');
  await expect(page.getByTestId('gt-answer')).toContainText('Output 96 rpm');
  await page.getByTestId('gt-pairs').fill('18-54');
  await expect(page.getByTestId('gt-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=gears&seed=7');
  const set = practiceSet(7, 5, ['gears']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Gear train speeds');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
