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

test('Integer partitions lab: lists, Ferrers diagrams, rules, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('ferrers');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 562');
  await page.getByTestId('lab-integer').click();
  await expect(page).toHaveURL(/\/lab\/partitions$/);

  await expect(page.getByTestId('pt-answer')).toHaveText('p(5) = 7: 5 can be split in 7 ways.');
  await expect(page.getByTestId('lab-note')).toHaveText('5 = 5. Columns read as rows give the conjugate 1 + 1 + 1 + 1 + 1. The Durfee square has side 1.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('5 = 3 + 2. Columns read as rows give the conjugate 2 + 2 + 1. The Durfee square has side 2.');
  await both(page, '/lab/partitions of 5', findings);

  await page.getByTestId('pt-example-1').click();
  await expect(page.getByTestId('pt-answer')).toHaveText('6 of the 22 partitions of 8 are into different parts.');
  await expect(page.getByTestId('pt-line').first()).toHaveText('Euler’s theorem: as many partitions into different parts (6) as into odd parts (6).');
  await page.getByTestId('pt-example-2').click();
  await expect(page.getByTestId('pt-answer')).toHaveText('8 of the 42 partitions of 10 are into exactly 3 parts.');
  await both(page, '/lab/partitions three parts', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('pt-k').fill('11');
  await expect(page.getByTestId('pt-error')).toHaveText('k must be a whole number from 1 to 10. Showing the last answer that worked.');
  await expect(page.getByTestId('pt-answer')).toContainText('exactly 3 parts');
  await page.getByTestId('pt-rule-self').click();
  await page.getByTestId('pt-n').fill('2');
  await expect(page.getByTestId('pt-error')).toHaveCount(0);
  await expect(page.getByTestId('pt-none')).toBeVisible();

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=partitions&seed=7');
  const set = practiceSet(7, 5, ['partitions']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Integer partitions');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
