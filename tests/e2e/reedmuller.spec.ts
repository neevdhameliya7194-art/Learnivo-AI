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

test('Reed–Muller lab: butterfly, polarity, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('reed–muller');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 830');
  await page.getByTestId('lab-reed–muller').click();
  await expect(page).toHaveURL(/\/lab\/reedmuller$/);

  await expect(page.getByTestId('rm-answer')).toHaveText('F = AB ⊕ AC ⊕ BC. That is 3 terms, the fewest possible with fixed inputs.');
  await expect(page.getByTestId('lab-note')).toHaveText('Start with the output column of the truth table. There are 3 rounds, one for each input.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('rm-butterfly')).toHaveAttribute('aria-label', 'Column after 1 rounds: 0 0 0 1 0 1 1 0.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('rm-butterfly')).toHaveAttribute('aria-label', 'Column after 3 rounds: 0 0 0 1 0 1 1 0.');
  await both(page, '/lab/reedmuller majority', findings);

  await page.getByTestId('rm-example-2').click();
  await expect(page.getByTestId('rm-answer')).toHaveText('F = 1 ⊕ A ⊕ B ⊕ C ⊕ AB ⊕ AC ⊕ BC ⊕ ABC. That is 8 terms; the shortest choice needs 1.');
  for (const v of ['A', 'B', 'C']) await page.getByTestId('rm-var-' + v).click();
  await expect(page.getByTestId('rm-answer')).toHaveText('F = A′B′C′. That is 1 term, the fewest possible with fixed inputs.');
  await expect(page.getByTestId('rm-line').nth(1)).toHaveText('No XOR gate is needed.');
  await page.getByTestId('rm-example-4').click();
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/reedmuller primes', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('rm-example-1').click();
  await page.getByTestId('rm-table').fill('0110100');
  await expect(page.getByTestId('rm-error')).toHaveText('The column has 7 values. It needs 4 (two inputs), 8 (three inputs) or 16 (four inputs). Showing the last answer that worked.');
  await expect(page.getByTestId('rm-answer')).toContainText('F = A ⊕ B ⊕ C.');
  await page.getByTestId('rm-table').fill('0110');
  await expect(page.getByTestId('rm-error')).toHaveCount(0);
  await expect(page.getByTestId('rm-answer')).toContainText('F = A ⊕ B.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=reedmuller&seed=7');
  const set = practiceSet(7, 5, ['reedmuller']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Reed–Muller form');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
