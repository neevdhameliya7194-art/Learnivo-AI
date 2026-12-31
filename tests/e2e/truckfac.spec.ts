import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Truck factor lab: one expert, shared work, quick method, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('truck');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 810');
  await page.getByTestId('lab-truck').click();
  await expect(page).toHaveURL(/\/lab\/truckfac$/);

  await expect(page.getByTestId('tf-answer')).toHaveText('Truck factor 1. Without Asha, nobody knows 3 of the 5 files.');
  await expect(page.getByTestId('tf-now')).toHaveText('3 of 5 files lost (60%). The project stops.');
  await expect(page.getByTestId('tf-file-0')).toContainText('nobody left');
  await both(page, '/lab/truckfac one expert', findings);
  await page.getByTestId('tf-person-0').click();
  await expect(page.getByTestId('tf-now')).toHaveText('0 of 5 files lost (0%). The project can go on.');
  await page.getByTestId('tf-person-2').click();
  await expect(page.getByTestId('tf-now')).toHaveText('1 of 5 files lost (20%). The project can go on.');
  await page.getByTestId('tf-example-1').click();
  await expect(page.getByTestId('tf-answer')).toHaveText('Truck factor 3. Without Asha, Ravi and Meena, nobody knows 3 of the 6 files.');
  await expect(page.getByTestId('tf-groups')).toHaveText('4 different groups of 3 would stop the project. The answer names one of them.');
  await both(page, '/lab/truckfac shared', findings);
  await page.getByTestId('tf-example-2').click();
  await expect(page.getByTestId('tf-answer')).toHaveText('Truck factor 2. Without Ravi and Meena, nobody knows 4 of the 8 files.');
  await expect(page.getByTestId('tf-greedy')).toContainText('That is 3 people, but Ravi and Meena are enough.');
  await both(page, '/lab/truckfac quick method', findings);
  // Mistakes keep the last answer.
  await page.getByTestId('tf-limit').fill('100');
  await expect(page.getByTestId('tf-error')).toHaveText('The limit is a number from 0 to 99 percent. Showing the last answer that worked.');
  await expect(page.getByTestId('tf-answer')).toContainText('Truck factor 2.');
  await page.getByTestId('tf-limit').fill('60');
  await expect(page.getByTestId('tf-error')).toHaveCount(0);
  await expect(page.getByTestId('tf-answer')).toContainText('Truck factor 4.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=truckfac&seed=7');
  const set = practiceSet(7, 5, ['truckfac']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Truck factor');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
