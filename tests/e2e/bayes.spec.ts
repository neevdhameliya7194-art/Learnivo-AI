import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Naive Bayes lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('naive Bayes lab: play tennis, zero factor and smoothing, three classes, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('bayes');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 2 of 127');
  await page.getByTestId('lab-naive').click();
  await expect(page).toHaveURL(/\/lab\/bayes$/);

  await expect(page.getByTestId('bayes-answer')).toHaveText('Play = No');
  await expect(page.getByTestId('bayes-scores')).toContainText('0.0206');
  await expect(page.getByTestId('bayes-scores')).toContainText('0.00529');
  await expect(page.getByTestId('bayes-scores')).toContainText('79.5%');
  await expect(page.getByTestId('bayes-working')).toHaveText([
    'P(No) × P(Sunny | No) × P(Cool | No) × P(High | No) × P(Strong | No) = 5/14 × 3/5 × 1/5 × 4/5 × 3/5 = 0.0206',
    'P(Yes) × P(Sunny | Yes) × P(Cool | Yes) × P(High | Yes) × P(Strong | Yes) = 9/14 × 2/9 × 3/9 × 3/9 × 3/9 = 0.00529',
  ]);
  await expect(page.getByTestId('bayes-factor').first()).toHaveText('P(Outlook = Sunny | No) = 3/5 = 0.6');
  await both(page, '/lab/bayes play tennis', findings);

  await page.getByTestId('bayes-example-1').click();
  await expect(page.getByTestId('bayes-answer')).toHaveText('Play = Yes');
  await expect(page.getByTestId('bayes-note')).toHaveText(['No has a zero factor, which wipes out the whole product. Laplace smoothing avoids this.']);
  await page.getByTestId('bayes-laplace').click();
  await expect(page.getByTestId('bayes-factor').first()).toHaveText('P(Outlook = Overcast | No) = (0+1)/(5+3) = 0.125');
  await expect(page.getByTestId('bayes-note')).toHaveCount(0);
  await both(page, '/lab/bayes laplace', findings);
  await page.getByTestId('bayes-plain').click();

  await page.getByTestId('bayes-example-2').click();
  await expect(page.getByTestId('bayes-answer')).toHaveText('Fruit = Orange');
  await expect(page.getByTestId('bayes-working')).toHaveCount(3);

  // Mistakes keep the last result.
  await page.getByTestId('bayes-query').fill('Taste = Sweet');
  await expect(page.getByTestId('bayes-error')).toContainText('There is no attribute "Taste". The attributes are Colour, Shape.');
  await expect(page.getByTestId('bayes-answer')).toHaveText('Fruit = Orange');
  await page.getByTestId('bayes-query').fill('Colour = Purple');
  await expect(page.getByTestId('bayes-answer')).toHaveText('No decision: every product is 0');
  await expect(page.getByTestId('bayes-note').first()).toHaveText('Colour = Purple never appears in the table, so every class gets 0 for it.');
  await page.getByTestId('bayes-query').fill('shape = long');
  await expect(page.getByTestId('bayes-answer')).toHaveText('Fruit = Banana');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=bayes&seed=5');
  const set = practiceSet(5, 5, ['bayes']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Naive Bayes probability');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
