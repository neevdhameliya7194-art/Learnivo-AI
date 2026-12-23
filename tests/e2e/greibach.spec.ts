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

test('Greibach normal form lab: stages, derivation, a word outside the language, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('greibach');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 585');
  await page.getByTestId('lab-greibach').click();
  await expect(page).toHaveURL(/\/lab\/greibach$/);

  await expect(page.getByTestId('gn-answer')).toHaveText('Greibach normal form: 17 rules over 3 variables, 1 of them new (A′). The word babb is derived in 4 steps, one for each letter.');
  await expect(page.getByTestId('gn-final').first()).toHaveText('S → a S A | b A | a S A′ A | b A′ A | a');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('gn-stage-line').nth(1)).toHaveText('A → AAS | aS | b');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toContainText('A → A α with α = A S, and A → β with β = a S or b.');
  await both(page, '/lab/greibach textbook', findings);

  await page.getByTestId('gn-example-3').click();
  await expect(page.getByTestId('gn-answer')).toContainText('The word xpxmx is derived in 5 steps');
  await both(page, '/lab/greibach sums', findings);
  await page.getByTestId('gn-example-2').click();
  await expect(page.getByTestId('gn-final')).toHaveText(['S → a S Tb | a Tb', 'Tb → b']);
  await page.getByTestId('gn-word').fill('aabbb');
  await expect(page.getByTestId('gn-answer')).toContainText('The grammar does not generate aabbb.');
  await expect(page.getByTestId('gn-none')).toBeVisible();
  await both(page, '/lab/greibach not generated', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('gn-grammar').fill('S -> aSb | ε');
  await expect(page.getByTestId('gn-error')).toHaveText('S → ε is an ε-rule. Remove ε-rules first; the Chomsky normal form lab shows how. Showing the last answer that worked.');
  await expect(page.getByTestId('gn-answer')).toContainText('does not generate aabbb');
  await page.getByTestId('gn-grammar').fill('S -> Sb | a');
  await expect(page.getByTestId('gn-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=greibach&seed=7');
  const set = practiceSet(7, 5, ['greibach']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Greibach normal form');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
