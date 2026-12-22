import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Burnside lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Burnside lab: necklaces, bracelets, the symmetry table, a brute-force list, big counts, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('bracelets');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 523');
  await page.getByTestId('lab-necklaces').click();
  await expect(page).toHaveURL(/\/lab\/burnside$/);

  await expect(page.getByTestId('bn-answer')).toHaveText('With 2 colours there are 14 different necklaces (turning allowed) of 6 beads, out of 64 colourings of the beads in a fixed row. Burnside’s lemma averages the colourings each of the 6 symmetries leaves unchanged: (1/6)(2^6 + 2^3 + 2·2^2 + 2·2^1) = 84 / 6 = 14.');
  await expect(page.getByTestId('bn-table')).toContainText('turn 3');
  await expect(page.getByTestId('bn-total')).toHaveText('Total fixed colourings 84; divided by 6 symmetries = 14.');
  await expect(page.getByTestId('bn-listed')).toHaveText('Listing every pattern by brute force finds 14, the same as Burnside. Letters name the colours, read clockwise from the top.');
  await both(page, '/lab/burnside necklaces', findings);

  await page.getByTestId('bn-example-1').click();
  await expect(page.getByTestId('bn-answer')).toContainText('there are 13 different bracelets (turning and flipping allowed) of 6 beads');
  await expect(page.getByTestId('bn-table')).toContainText('flip on gaps');
  await page.getByTestId('bn-example-3').click();
  await expect(page.getByTestId('bn-answer')).toContainText('(1/10)(3^5 + 4·3^1 + 5·3^3) = 390 / 10 = 39.');
  await both(page, '/lab/burnside bracelets', findings);

  // Large counts are exact, and too many to list.
  await page.getByTestId('bn-n').fill('30');
  await page.getByTestId('bn-k').fill('10');
  await expect(page.getByTestId('bn-answer')).toContainText('there are 16,666,666,666,669,433,333,666,736,748 different bracelets');
  await expect(page.getByTestId('bn-listed')).toHaveText('1,000,000,000,000,000,000,000,000,000,000 colourings are too many to list here; Burnside’s lemma counts them without listing.');
  await page.getByTestId('bn-n').fill('12');
  await page.getByTestId('bn-k').fill('2');
  await page.getByTestId('bn-group-rotations').click();
  await expect(page.getByTestId('bn-listed')).toHaveText('Listing every pattern by brute force finds 352, the same as Burnside; the first 48 are drawn. Letters name the colours, read clockwise from the top.');

  // Mistakes keep the last answer.
  await page.getByTestId('bn-n').fill('31');
  await expect(page.getByTestId('bn-error')).toHaveText('The number of beads is a whole number from 1 to 30. Showing the last answer that worked.');
  await expect(page.getByTestId('bn-answer')).toContainText('there are 352 different necklaces');
  await page.getByTestId('bn-n').fill('4');
  await page.getByTestId('bn-k').fill('0');
  await expect(page.getByTestId('bn-error')).toHaveText('The number of colours is a whole number from 1 to 10. Showing the last answer that worked.');
  await page.getByTestId('bn-k').fill('3');
  await expect(page.getByTestId('bn-error')).toHaveCount(0);
  await expect(page.getByTestId('bn-answer')).toContainText('(1/4)(3^4 + 3^2 + 2·3^1) = 96 / 4 = 24.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=burnside&seed=7');
  const set = practiceSet(7, 5, ['burnside']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Necklaces and Burnside’s lemma');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
