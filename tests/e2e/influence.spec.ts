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

test('Influence lines lab: worst train position, shear, absolute maximum moment, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('influence');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 587');
  await page.getByTestId('lab-influence').click();
  await expect(page).toHaveURL(/\/lab\/influence$/);

  await expect(page.getByTestId('il-answer')).toHaveText('At 8 m from A the train causes at most 1136 kN·m of moment, with the front load 13 m from A. The largest moment anywhere is 1181 kN·m, 9.733 m from A.');
  await expect(page.getByTestId('il-line').nth(2)).toHaveText('Largest moment at the section: 40 × 2.8 + 100 × 4 + 100 × 4.8 + 60 × 2.4 = 1136 kN·m.');
  await both(page, '/lab/influence lorry', findings);
  await page.getByTestId('il-view-shear').click();
  await expect(page.getByTestId('il-position')).toContainText('Largest positive shear at the section: 112 kN.');
  await both(page, '/lab/influence shear', findings);
  await page.getByTestId('il-view-reaction').click();
  await expect(page.getByTestId('il-position')).toContainText('Largest reaction at A: 232 kN.');

  await page.getByTestId('il-example-1').click();
  await expect(page.getByTestId('il-answer')).toContainText('The largest moment anywhere is 367.5 kN·m, 6.75 m from A.');
  await page.getByTestId('il-example-3').click();
  await page.getByTestId('il-view-shearNeg').click();
  await expect(page.getByTestId('il-position')).toHaveText('Largest negative shear at the section: −25 kN. Loads: 50 kN at 2 m, ordinate −0.5; load 2 off the beam.');
  await both(page, '/lab/influence short span', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('il-loads').fill('40, 60');
  await expect(page.getByTestId('il-error')).toHaveText('Say how far 60 is behind the first load, like 60 @ 3. Showing the last answer that worked.');
  await expect(page.getByTestId('il-answer')).toContainText('At 2 m from A the train causes at most 50 kN·m');
  await page.getByTestId('il-loads').fill('40, 60 @ 1');
  await expect(page.getByTestId('il-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=influence&seed=7');
  const set = practiceSet(7, 5, ['influence']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Influence lines');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
