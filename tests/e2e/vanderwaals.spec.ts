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

test('Van der Waals lab: real against ideal, two phases, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('waals');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 587');
  await page.getByTestId('lab-real').click();
  await expect(page).toHaveURL(/\/lab\/vanderwaals$/);

  await expect(page.getByTestId('vw-answer')).toHaveText('CO₂ is at 70.09 bar. An ideal gas would show 106.4 bar, so Z = 0.6586: 34.14% lower.');
  await expect(page.getByTestId('vw-line').first()).toHaveText('Molar volume v = V/n = 0.5/2 = 0.25 L/mol.');
  await both(page, '/lab/vanderwaals bottle', findings);

  await page.getByTestId('vw-example-1').click();
  await expect(page.getByTestId('vw-answer')).toHaveText('CO₂ is part liquid, part vapour here, at 52.84 bar. An ideal gas would show 155.2 bar.');
  await expect(page.getByTestId('vw-line').nth(3)).toContainText('Maxwell’s equal-area rule');
  await both(page, '/lab/vanderwaals part liquid', findings);
  await page.getByTestId('vw-example-2').click();
  await expect(page.getByTestId('vw-answer')).toHaveText('H₂ is at 315.1 bar. An ideal gas would show 249.4 bar, so Z = 1.263: 26.33% higher.');

  // Mistakes keep the last answer.
  await page.getByTestId('vw-volume').fill('0.1');
  await expect(page.getByTestId('vw-error')).toHaveText('The molecules alone fill nb = 0.1331 L, so the volume must be more than 0.1397 L. Showing the last answer that worked.');
  await expect(page.getByTestId('vw-answer')).toHaveText('H₂ is at 315.1 bar. An ideal gas would show 249.4 bar, so Z = 1.263: 26.33% higher.');
  await page.getByTestId('vw-volume').fill('50');
  await expect(page.getByTestId('vw-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=vanderwaals&seed=7');
  const set = practiceSet(7, 5, ['vanderwaals']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Van der Waals gas');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
