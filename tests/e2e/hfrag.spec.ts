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

test('Horizontal fragmentation lab: minterms, contradictions, query, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('horizontal fragmentation');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 720');
  await page.getByTestId('lab-horizontal').click();
  await expect(page).toHaveURL(/\/lab\/hfrag$/);

  await expect(page.getByTestId('hf-answer')).toHaveText('2 predicates give 4 minterms. The table splits into 4 fragments.');
  await expect(page.getByTestId('hf-needed')).toHaveText('The query (city = Pune) needs F1, F2: 2 of 4 fragments.');
  await expect(page.getByTestId('hf-table')).toContainText('Meera');
  await page.getByTestId('hf-show-1').click();
  await expect(page.getByTestId('hf-table')).toContainText('Asha');
  await both(page, '/lab/hfrag city and salary', findings);
  await page.getByTestId('hf-example-1').click();
  await expect(page.getByTestId('hf-answer')).toHaveText('2 predicates give 4 minterms; 1 contradicts itself. The table splits into 3 fragments.');
  await expect(page.getByTestId('hf-impossible')).toContainText('city = Pune and city = Delhi');
  await page.getByTestId('hf-example-2').click();
  await expect(page.getByTestId('hf-answer')).toHaveText('3 predicates give 8 minterms; 4 contradict themselves. The table splits into 4 fragments, 1 of them empty now.');
  await expect(page.getByTestId('hf-list')).toContainText('F2: salary ≥ 30000 and salary < 50000');
  await page.getByTestId('hf-show-3').click();
  await expect(page.getByTestId('hf-empty')).toContainText('No row at the moment.');
  await both(page, '/lab/hfrag salary bands', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('hf-preds').fill('city > Pune');
  await expect(page.getByTestId('hf-error')).toHaveText('city holds text. Use = or ≠ with it. Showing the last answer that worked.');
  await expect(page.getByTestId('hf-answer')).toContainText('3 predicates');
  await page.getByTestId('hf-preds').fill('city = Surat');
  await expect(page.getByTestId('hf-error')).toHaveCount(0);
  await expect(page.getByTestId('hf-answer')).toHaveText('1 predicate gives 2 minterms. The table splits into 2 fragments.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=hfrag&seed=7');
  const set = practiceSet(7, 5, ['hfrag']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Horizontal fragmentation');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
