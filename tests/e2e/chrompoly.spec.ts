import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The chromatic polynomial lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Chromatic polynomial lab: splits into colour classes, checks, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('colourings');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 585');
  await page.getByTestId('lab-chromatic').click();
  await expect(page).toHaveURL(/\/lab\/chrompoly$/);

  await expect(page.getByTestId('cp-answer')).toHaveText('P(G, k) = k⁴ − 4k³ + 6k² − 3k. With k = 3 colours there are 18 proper colourings; the chromatic number is 2.');
  await expect(page.getByTestId('cp-table')).toHaveText('P(G, 0), P(G, 1), …, P(G, 5) = 0, 0, 2, 18, 84, 260.');
  await expect(page.getByTestId('cp-splits')).toHaveText('Ways to split the 4 vertices into j non-empty colour classes with no edge inside a class: a1 = 0, a2 = 1, a3 = 2, a4 = 1.');
  await expect(page.getByTestId('cp-sum')).toHaveText('Each split into j classes can be given colours in k(k − 1)…(k − j + 1) ways, so P(G, k) = 1 × k(k − 1) + 2 × k(k − 1)(k − 2) + 1 × k(k − 1)…(k − 3) = k⁴ − 4k³ + 6k² − 3k.');
  await expect(page.getByTestId('cp-checks')).toContainText('the next coefficient is −4 = −(number of edges, 4)');
  await both(page, '/lab/chrompoly 4-cycle', findings);

  await page.getByTestId('cp-example-3').click();
  await expect(page.getByTestId('cp-answer')).toHaveText('P(G, k) = k¹⁰ − 15k⁹ + 105k⁸ − 455k⁷ + 1353k⁶ − 2861k⁵ + 4275k⁴ − 4305k³ + 2606k² − 704k. With k = 3 colours there are 120 proper colourings; the chromatic number is 3.');
  await expect(page.getByTestId('cp-table')).toHaveText('P(G, 0), P(G, 1), …, P(G, 5) = 0, 0, 0, 120, 12,960, 332,880.');
  await both(page, '/lab/chrompoly Petersen', findings);

  await page.getByTestId('cp-example-2').click();
  await expect(page.getByTestId('cp-answer')).toHaveText('P(G, k) = k⁶ − 10k⁵ + 40k⁴ − 80k³ + 79k² − 30k. With k = 4 colours there are 120 proper colourings; the chromatic number is 4.');

  // Mistakes keep the last answer.
  await page.getByTestId('cp-edges').fill('A-A');
  await expect(page.getByTestId('cp-error')).toContainText('A-A joins a vertex to itself. A simple graph has no loops. Showing the last answer that worked.');
  await expect(page.getByTestId('cp-answer')).toContainText('chromatic number is 4.');
  await page.getByTestId('cp-edges').fill('A-B, B-C, C-A, C-D');
  await page.getByTestId('cp-k').fill('25');
  await expect(page.getByTestId('cp-error')).toContainText('The number of colours k is a whole number from 0 to 20.');
  await page.getByTestId('cp-k').fill('5');
  await expect(page.getByTestId('cp-error')).toHaveCount(0);
  await expect(page.getByTestId('cp-answer')).toHaveText('P(G, k) = k⁴ − 4k³ + 5k² − 2k. With k = 5 colours there are 240 proper colourings; the chromatic number is 3.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=chrompoly&seed=7');
  const set = practiceSet(7, 5, ['chrompoly']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Chromatic polynomial');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
