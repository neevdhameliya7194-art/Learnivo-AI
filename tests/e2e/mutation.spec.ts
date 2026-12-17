import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The mutation testing lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Mutation testing lab: kill matrix, live and equivalent mutants, killing tests, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('mutants');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 340');
  await page.getByTestId('lab-mutation').click();
  await expect(page).toHaveURL(/\/lab\/mutation$/);

  await expect(page.getByTestId('mu-answer')).toHaveText('Mutation score 50%: 4 of 8 mutants killed, 4 live (M1, M4, M7, M8). 1 equivalent (M9) left out.');
  await expect(page.getByTestId('mu-expected')).toHaveText('Original outputs: (50, 80) → true; (20, 90) → false.');
  await expect(page.getByTestId('mu-code')).toHaveText('pass = m >= 40 && att >= 75');
  await expect(page.getByTestId('mu-row-M2')).toHaveText('M2 · ROR · m >= 40 → m <= 40 · killed by T1, T2');
  await expect(page.getByTestId('mu-row-M9')).toHaveText('M9 · CRP · m >= 40 → m > 39 · equivalent');
  await expect(page.getByTestId('mu-row-M1')).toHaveText('M1 · ROR · m >= 40 → m > 40 · LIVE');

  // A suggested boundary test kills three live mutants at once.
  await page.getByTestId('mu-kill-M1').click();
  await expect(page.getByTestId('mu-tests')).toHaveValue('50, 80; 20, 90; 40, 75');
  await expect(page.getByTestId('mu-answer')).toHaveText('Mutation score 87.5%: 7 of 8 mutants killed, 1 live (M7). 1 equivalent (M9) left out.');
  await expect(page.getByTestId('mu-kill-M1')).toHaveCount(0);
  await page.getByTestId('mu-kill-M7').click();
  await expect(page.getByTestId('mu-answer')).toHaveText('Mutation score 100%: all 8 mutants that can be killed are killed. 1 equivalent (M9) left out.');
  await expect(page.getByTestId('mu-step-10')).toHaveText('Mutation score = killed ÷ (mutants − equivalent) = 8 ÷ (9 − 1) = 100%.');
  await both(page, '/lab/mutation pass rule', findings);

  await page.getByTestId('mu-example-3').click();
  await expect(page.getByTestId('mu-code')).toHaveText('d = a > b ? a - b : b - a');
  await expect(page.getByTestId('mu-answer')).toHaveText('Mutation score 83.33%: 5 of 6 mutants killed, 1 live (M3). 1 equivalent (M1) left out.');
  await expect(page.getByTestId('mu-step-3')).toHaveText('M3 (ROR, a > b → a != b) is live: every test gives the same output. A test such as (0, 1) would kill it.');
  await page.getByTestId('mu-prog-max').click();
  await expect(page.getByTestId('mu-answer')).toHaveText('Mutation score 71.43%: 5 of 7 mutants killed, 2 live (M5, M7). 1 equivalent (M1) left out.');
  await expect(page.getByTestId('mu-expected')).toHaveText('Original outputs: (7, 2) → 7; (2, 2) → 2.');
  await both(page, '/lab/mutation larger of two', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('mu-tests').fill('7, 2; 101, 2');
  await expect(page.getByTestId('mu-error')).toContainText('In "101, 2", each input must be a whole number from 0 to 100.');
  await expect(page.getByTestId('mu-answer')).toContainText('Mutation score 71.43%');
  await page.getByTestId('mu-tests').fill('5, 3; 3, 5');
  await expect(page.getByTestId('mu-error')).toHaveCount(0);
  await expect(page.getByTestId('mu-answer')).toHaveText('Mutation score 100%: all 7 mutants that can be killed are killed. 1 equivalent (M1) left out.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=mutation&seed=7');
  const set = practiceSet(7, 5, ['mutation']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Mutation testing');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
