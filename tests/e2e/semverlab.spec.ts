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

test('Semantic versioning lab: ranges, conflicts, pre-releases, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('semantic versioning');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 632');
  await page.getByTestId('lab-semantic').click();
  await expect(page).toHaveURL(/\/lab\/semverlab$/);

  await expect(page.getByTestId('sv-answer')).toHaveText('Version 1.4.2 is installed: the highest of 2 that fit all 2 requirements.');
  await expect(page.getByTestId('sv-line').nth(1)).toHaveText('~1.4.0 means ≥ 1.4.0 and < 1.5.0.');
  await expect(page.getByTestId('sv-next').nth(1)).toHaveText('You add something and old programs still work: 2.2.0');
  await both(page, '/lab/semverlab agree', findings);
  await page.getByTestId('sv-example-1').click();
  await expect(page.getByTestId('sv-answer')).toHaveText('No version fits all 2 requirements.');
  await expect(page.getByTestId('sv-line').nth(2)).toHaveText('Each requirement can be met alone, but not all together. Dropping ^1.4.0 or ^2.0.0 would solve it.');
  await both(page, '/lab/semverlab conflict', findings);
  await page.getByTestId('sv-example-3').click();
  await expect(page.getByTestId('sv-answer')).toHaveText('Version 2.0.0 is installed: the only one that fits all 2 requirements.');

  // Mistakes keep the last answer.
  await page.getByTestId('sv-range-0').fill('latest');
  await expect(page.getByTestId('sv-error')).toHaveText('"latest" is not a requirement that the lab knows. Use ^1.2.0, ~1.2.0, 1.x, >=1.2.0 <2.0.0 or an exact version. Showing the last answer that worked.');
  await expect(page.getByTestId('sv-answer')).toContainText('Version 2.0.0');
  await page.getByTestId('sv-range-0').fill('^1.2.0');
  await expect(page.getByTestId('sv-error')).toHaveCount(0);
  await expect(page.getByTestId('sv-answer')).toContainText('Version 1.5.0');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=semverlab&seed=7');
  const set = practiceSet(7, 5, ['semverlab']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Semantic versioning');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
