import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Ramsey lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Ramsey lab: one-colour triangles, Goodman counting, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('ramsey');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 822');
  await page.getByTestId('lab-ramsey').click();
  await expect(page).toHaveURL(/\/lab\/ramsey$/);

  await expect(page.getByTestId('rm-answer')).toHaveText("2 one-colour triangles (0 red, 2 blue): 246, 256. That is the fewest possible for 6 people (Goodman's bound is 2).");
  await expect(page.getByTestId('rm-working-1')).toHaveText('A triangle with both colours has exactly two corners where a red and a blue side meet. Corners like that: Σ red·blue = 3·2 + 2·3 + 3·2 + 2·3 + 2·3 + 2·3 = 36.');
  await expect(page.getByTestId('rm-working-2')).toHaveText('Two-coloured triangles = 36 / 2 = 18, so one-colour triangles = 20 − 18 = 2.');
  await both(page, '/lab/ramsey six people', findings);

  await page.getByTestId('rm-example-0').click();
  await expect(page.getByTestId('rm-answer')).toHaveText('No one-colour triangle: no three people are all friends or all strangers. This is possible only up to 5 people, because R(3, 3) = 6.');
  await page.getByTestId('rm-example-3').click();
  await expect(page.getByTestId('rm-answer')).toHaveText('6 one-colour triangles (3 red, 3 blue): 123, 146, 246, 247, 345, 567. Every colouring of K7 has at least 4, because R(3, 3) = 6.');
  await expect(page.getByTestId('rm-working-3')).toHaveText("Goodman's bound: every colouring of K7 has at least C(7, 3) − ⌊7/2 · ⌊(6/2)²⌋⌋ = 4 one-colour triangles.");
  await both(page, '/lab/ramsey seven people', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('rm-red').fill('1-2, 2-9');
  await expect(page.getByTestId('rm-error')).toHaveText('The pair 2-9 uses a person who is not there: number them 1 to 7. Showing the last answer that worked.');
  await expect(page.getByTestId('rm-answer')).toContainText('6 one-colour triangles (3 red, 3 blue)');
  await page.getByTestId('rm-n').fill('4');
  await page.getByTestId('rm-red').fill('1-2');
  await expect(page.getByTestId('rm-error')).toHaveCount(0);
  await expect(page.getByTestId('rm-answer')).toHaveText('2 one-colour triangles (0 red, 2 blue): 134, 234. With 4 people a colouring without one exists, such as the red path 1-2-3-4 with every other pair blue.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=ramsey&seed=7');
  const set = practiceSet(7, 5, ['ramsey']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Ramsey numbers: monochromatic triangles');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
