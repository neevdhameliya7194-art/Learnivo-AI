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

test('Self-attention lab: scores, scaling, softmax weights, the causal mask, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('self-attention');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 534');
  await page.getByTestId('lab-self-attention').click();
  await expect(page).toHaveURL(/\/lab\/attention$/);

  await expect(page.getByTestId('att-answer')).toHaveText('The last token, “sat”, attends mostly to “cat” (weight 0.576). Its output is [0.424, 0.86].');
  await expect(page.getByTestId('lab-note')).toHaveText('the: q·k = [1, 0, 1]; divided by √2 = [0.7071, 0, 0.7071]; softmax = [0.4011, 0.1978, 0.4011]; output = [0.8022, 0.5989].');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toContainText('cat: q·k = [0, 3, 1]');
  await expect(page.getByTestId('att-table')).toContainText('0.7337');
  await both(page, '/lab/attention open', findings);

  await page.getByTestId('att-causal').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('cat: q·k = [0, 3, −∞]; divided by √2 = [0, 2.121, −∞]; softmax = [0.107, 0.893, 0]; output = [0.107, 0.893].');
  await expect(page.getByTestId('att-line').nth(2)).toHaveText('The causal mask sets the scores of later tokens to −∞, so their weights are exactly 0.');
  await both(page, '/lab/attention masked', findings);

  await page.getByTestId('att-example-2').click();
  await expect(page.getByTestId('att-answer')).toHaveText('The last token, “tea”, attends equally to I and tea (weight 0.4955 each). Its output is [0.9909, 0.5045].');
  await expect(page.getByTestId('lab-note')).toContainText('I: q·k = [12, 8, 14]; softmax = [0.1189, 0.002179, 0.8789]');

  // Mistakes keep the last answer.
  await page.getByTestId('att-k').fill('1 0; 0 1');
  await expect(page.getByTestId('att-error')).toHaveText('K needs one row per token: 3 rows separated by semicolons, not 2. Showing the last answer that worked.');
  await expect(page.getByTestId('att-answer')).toContainText('“tea”, attends equally');
  await page.getByTestId('att-k').fill('1 1 1 1; 1 1 1 1; 1 1 1 1');
  await expect(page.getByTestId('att-error')).toHaveCount(0);
  await expect(page.getByTestId('att-answer')).toContainText('attends equally to every token (weight 0.3333 each)');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=attention&seed=7');
  const set = practiceSet(7, 5, ['attention']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Self-attention weights');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
