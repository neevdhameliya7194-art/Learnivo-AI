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

test('Candidate elimination lab: borders S and G, version space, a vote, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('find-s');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 742');
  await page.getByTestId('lab-candidate').click();
  await expect(page).toHaveURL(/\/lab\/candelim$/);

  await expect(page.getByTestId('ce-answer')).toHaveText('6 hypotheses still fit: S = ⟨sunny, warm, ?, strong, ?, ?⟩ and G = ⟨sunny, ?, ?, ?, ?, ?⟩, ⟨?, warm, ?, ?, ?, ?⟩.');
  await expect(page.getByTestId('ce-step')).toHaveText('Before any example');
  for (let i = 0; i < 3; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('ce-step')).toHaveText('After example 3');
  await expect(page.getByTestId('ce-g')).toContainText('⟨?, ?, ?, ?, ?, same⟩');
  await expect(page.getByTestId('ce-vote')).toHaveText('6 of 6 rules say yes. Every rule says yes, so the answer is yes.');
  await page.getByTestId('ce-ask-1-cold').click();
  await expect(page.getByTestId('ce-vote')).toHaveText('2 of 6 rules say yes. The rules disagree, so more examples are needed.');
  await both(page, '/lab/candelim enjoy sport', findings);

  await page.getByTestId('ce-example-1').click();
  await expect(page.getByTestId('ce-answer')).toHaveText('The rule is learned exactly: ⟨small, ?, circle⟩.');
  await both(page, '/lab/candelim learned', findings);
  await page.getByTestId('ce-example-2').click();
  await expect(page.getByTestId('ce-answer')).toHaveText('The version space is empty: no rule of this kind fits every example.');
  await expect(page.getByTestId('ce-finds')).toContainText('It wrongly accepts 1 of the no examples and never notices.');
  await both(page, '/lab/candelim impossible', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ce-text').fill('Colour, Shape\nred, round, maybe');
  await expect(page.getByTestId('ce-error')).toHaveText('Example 1 must end in yes or no. Showing the last answer that worked.');
  await expect(page.getByTestId('ce-answer')).toContainText('The version space is empty');
  await page.getByTestId('ce-text').fill('Colour, Shape\nred, round, no');
  await expect(page.getByTestId('ce-error')).toHaveCount(0);
  await expect(page.getByTestId('ce-answer')).toHaveText('Only the rule that always says no fits these examples.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=candelim&seed=7');
  const set = practiceSet(7, 5, ['candelim']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Candidate elimination');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
