import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The APFD lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('APFD lab: textbook orders, greedy and best orders, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('apfd');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 398');
  await page.getByTestId('lab-apfd').click();
  await expect(page).toHaveURL(/\/lab\/apfd$/);

  await expect(page.getByTestId('ap-answer')).toHaveText('APFD 50% for T1 → T2 → T3 → T4 → T5; the best order, T3 → T5 → T1 → T2 → T4, reaches 84%.');
  await expect(page.getByTestId('ap-found')).toHaveText('Faults found after each test: 2, 4, 7, 7, 10 of 10.');
  await expect(page.getByTestId('ap-step-3')).toHaveText('APFD = 1 − 30 ÷ (5 × 10) + 1 ÷ (2 × 5) = 0.4 + 0.1 = 0.5, that is 50%.');
  await expect(page.getByTestId('ap-total')).toHaveText('Total coverage greedy: T3 → T2 → T5 → T1 → T4, APFD 78%');
  await expect(page.getByTestId('ap-additional')).toHaveText('Additional coverage greedy: T3 → T5 → T2 → T1 → T4, APFD 84%');
  await expect(page.getByTestId('ap-worst')).toHaveText('Worst order: T4 → T1 → T2 → T3 → T5, APFD 38%');

  await page.getByTestId('ap-example-1').click();
  await expect(page.getByTestId('ap-answer')).toHaveText('APFD 64% for T5 → T4 → T3 → T2 → T1; the best order, T3 → T5 → T1 → T2 → T4, reaches 84%.');
  await page.getByTestId('ap-use-best').click();
  await expect(page.getByTestId('ap-order')).toHaveValue('3 5 1 2 4');
  await expect(page.getByTestId('ap-answer')).toHaveText('APFD 84% for T3 → T5 → T1 → T2 → T4: no order finds the faults sooner.');
  await both(page, '/lab/apfd five tests', findings);

  // Additional greedy is not always the best order.
  await page.getByTestId('ap-example-3').click();
  await expect(page.getByTestId('ap-answer')).toHaveText('APFD 66.67% for T1 → T2 → T3; the best order, T2 → T3 → T1, reaches 72.22%.');
  await expect(page.getByTestId('ap-step-3')).toHaveText('APFD = 1 − 9 ÷ (3 × 6) + 1 ÷ (2 × 3) = 0.5 + 0.1667 = 0.6667, that is 66.67%.');
  await expect(page.getByTestId('ap-additional')).toHaveText('Additional coverage greedy: T1 → T2 → T3, APFD 66.67%');
  await expect(page.getByTestId('ap-best')).toHaveText('Best order: T2 → T3 → T1, APFD 72.22%');
  await both(page, '/lab/apfd greedy', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ap-finds').fill('1; 3');
  await expect(page.getByTestId('ap-error')).toContainText('Fault 2 is not found by any test: APFD needs every fault from 1 to 3 to be found.');
  await expect(page.getByTestId('ap-answer')).toContainText('APFD 66.67%');
  await page.getByTestId('ap-finds').fill('1 2; 3');
  await expect(page.getByTestId('ap-error')).toContainText('"3" in the order is not a test number from 1 to 2.');
  await page.getByTestId('ap-order').fill('');
  await expect(page.getByTestId('ap-error')).toHaveCount(0);
  await expect(page.getByTestId('ap-answer')).toHaveText('APFD 58.33% for T1 → T2: no order finds the faults sooner.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=apfd&seed=7');
  const set = practiceSet(7, 5, ['apfd']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Test case prioritisation (APFD)');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
