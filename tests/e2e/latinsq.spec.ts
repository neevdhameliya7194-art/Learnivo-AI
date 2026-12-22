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

test('Latin square lab: means, F tests, wrong squares and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('latin');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 549');
  await page.getByTestId('lab-latin').click();
  await expect(page).toHaveURL(/\/lab\/latinsq$/);

  await expect(page.getByTestId('ls-answer')).toHaveText('At the 5% level the treatments differ: F = 165.2, p < 0.0001. Highest mean: D with 32.75.');
  await expect(page.getByTestId('lab-note')).toHaveText('A stands once in every row and every column: 20 + 25 + 19 + 28 = 92, mean 23.');
  await expect(page.getByTestId('ls-line').first()).toHaveText('Grand total G = 436, correction factor G² ÷ 16 = 11881. Total SS = Σx² − 11881 = 349.');
  await expect(page.getByTestId('ls-line').last()).toContainText('F for the treatments would be 5.796 with p = 0.01095');
  await both(page, '/lab/latinsq field', findings);

  await page.getByTestId('ls-example-2').click();
  await expect(page.getByTestId('ls-answer')).toHaveText('At the 5% level the treatments do not differ significantly: F = 2.714, p = 0.2692. Highest mean: B with 13.67.');
  await both(page, '/lab/latinsq no effect', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ls-text').fill('A12 B15 C11\nA14 C13 B13\nC12 A14 B12');
  await expect(page.getByTestId('ls-error')).toHaveText('Column 1 has A twice. Every letter must stand once in each column. Showing the last answer that worked.');
  await expect(page.getByTestId('ls-answer')).toContainText('F = 2.714');
  await page.getByTestId('ls-example-1').click();
  await expect(page.getByTestId('ls-error')).toHaveCount(0);
  await expect(page.getByTestId('ls-answer')).toContainText('F = 13.62, p = 0.004369.');
  await page.getByTestId('ls-alpha-1').click();
  await expect(page.getByTestId('ls-answer')).toContainText('At the 1% level the treatments differ');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=latinsq&seed=7');
  const set = practiceSet(7, 5, ['latinsq']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Latin square design');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
