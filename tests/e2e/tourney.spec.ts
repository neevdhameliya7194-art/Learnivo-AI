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

test('Round-robin lab: ranking by insertion, kings, circles, flipping a game, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('rankings kings');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 830');
  await page.getByTestId('lab-round-robin').click();
  await expect(page).toHaveURL(/\/lab\/tourney$/);

  await expect(page.getByTestId('rr-answer')).toHaveText('Ranking C → E → A → D → B, where each player beat the next. Kings: A, B, C, D. Circles of three: 4.');
  await expect(page.getByTestId('lab-note')).toHaveText('1. Start the line with A.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('5. The first player in the line that E beat is A. C, just before, beat E. So E fits between them.');
  await expect(page.getByTestId('rr-line')).toHaveText('Line: C → E → A → D → B');
  await expect(page.getByTestId('rr-circles')).toContainText('C(5, 3) − Σ C(wins, 2) = 10 − 6 = 4.');
  await both(page, '/lab/tourney five', findings);
  await page.getByTestId('rr-example-1').click();
  await expect(page.getByTestId('rr-answer')).toHaveText('Ranking A → B → C → D. It is the only one, because nobody won in a circle.');
  await both(page, '/lab/tourney clear order', findings);
  await page.getByTestId('rr-flip-AD').click();
  await expect(page.getByTestId('rr-answer')).toHaveText('Ranking D → A → B → C, where each player beat the next. Kings: A, B, D. Circles of three: 2.');
  await page.getByTestId('rr-example-2').click();
  await expect(page.getByTestId('rr-answer')).toContainText('Kings: P, R, S.');
  await both(page, '/lab/tourney three', findings);
  // Mistakes keep the last answer.
  await page.getByTestId('rr-games').fill('A>B, B>C');
  await expect(page.getByTestId('rr-error')).toHaveText('A and C have not played. Every pair plays once. Showing the last answer that worked.');
  await expect(page.getByTestId('rr-answer')).toContainText('Kings: P, R, S.');
  await page.getByTestId('rr-games').fill('A>B, B>C, A>C');
  await expect(page.getByTestId('rr-error')).toHaveCount(0);
  await expect(page.getByTestId('rr-answer')).toContainText('Ranking A → B → C.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=tourney&seed=7');
  const set = practiceSet(7, 5, ['tourney']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Round-robin tournaments');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
