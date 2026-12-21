import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The objects into boxes lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('objects into boxes lab: the eight cases, listed arrangements, big numbers, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('stirling');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 464');
  await page.getByTestId('lab-objects').click();
  await expect(page).toHaveURL(/\/lab\/boxes$/);

  await expect(page.getByTestId('box-answer')).toHaveText('243 ways: 5 different objects into 3 different boxes');
  await expect(page.getByTestId('box-formula')).toHaveText('kⁿ = 3^5');
  await expect(page.getByTestId('box-listed')).toHaveCount(0);
  await page.getByTestId('box-empty-no').click();
  await expect(page.getByTestId('box-answer')).toHaveText('150 ways: 5 different objects into 3 different boxes, none empty');
  await expect(page.getByTestId('box-formula')).toHaveText('k! × S(n, k) = 3! × S(5, 3) = 6 × 25');
  await both(page, '/lab/boxes letters', findings);

  await page.getByTestId('box-example-1').click();
  await expect(page.getByTestId('box-answer')).toHaveText('84 ways: 10 identical objects into 4 different boxes, none empty');
  await expect(page.getByTestId('box-formula')).toHaveText('C(n − 1, k − 1) = C(9, 3)');
  await page.getByTestId('box-example-2').click();
  await expect(page.getByTestId('box-answer')).toHaveText('6 ways: 4 different objects into 3 identical boxes, none empty');
  await expect(page.getByTestId('box-listed')).toHaveText('{1}{2}{3 4}   ·   {1}{2 4}{3}   ·   {1}{2 3}{4}   ·   {1 4}{2}{3}   ·   {1 3}{2}{4}   ·   {1 2}{3}{4}');
  await page.getByTestId('box-example-3').click();
  await expect(page.getByTestId('box-answer')).toHaveText('4 ways: 7 identical objects into 3 identical boxes, none empty');
  await page.getByTestId('box-empty-yes').click();
  await expect(page.getByTestId('box-answer')).toHaveText('8 ways: 7 identical objects into 3 identical boxes');
  await expect(page.getByTestId('box-listed')).toHaveText('7   ·   6 + 1   ·   5 + 2   ·   5 + 1 + 1   ·   4 + 3   ·   4 + 2 + 1   ·   3 + 3 + 1   ·   3 + 2 + 2');
  await page.getByTestId('box-objects-distinct').click();
  await page.getByTestId('box-empty-no').click();
  await expect(page.getByTestId('box-answer')).toHaveText('301 ways: 7 different objects into 3 identical boxes, none empty');
  await both(page, '/lab/boxes partitions', findings);

  // Exact big numbers.
  await page.getByTestId('box-n').fill('50');
  await page.getByTestId('box-k').fill('10');
  await page.getByTestId('box-boxes-distinct').click();
  await page.getByTestId('box-empty-yes').click();
  await expect(page.getByTestId('box-answer')).toHaveText('100,000,000,000,000,000,000,000,000,000,000,000,000,000,000,000,000 (51 digits) ways: 50 different objects into 10 different boxes');

  // Mistakes keep the last answer.
  await page.getByTestId('box-n').fill('0');
  await expect(page.getByTestId('box-error')).toHaveText('Type the number of objects n as a whole number, 1 or more. Showing the last answer that worked.');
  await expect(page.getByTestId('box-answer')).toContainText('(51 digits) ways: 50 different objects into 10 different boxes');
  await page.getByTestId('box-n').fill('2');
  await page.getByTestId('box-k').fill('99');
  await expect(page.getByTestId('box-error')).toContainText('Use at most 60 boxes.');
  await page.getByTestId('box-k').fill('3');
  await page.getByTestId('box-empty-no').click();
  await expect(page.getByTestId('box-error')).toHaveCount(0);
  await expect(page.getByTestId('box-answer')).toHaveText('0 ways: 2 different objects into 3 different boxes, none empty (more boxes than objects, so some box must stay empty)');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=boxes&seed=7');
  const set = practiceSet(7, 5, ['boxes']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Objects into boxes');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
