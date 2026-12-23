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

test('Logical effort lab: delays, sizes, extra inverters, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('logical effort');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 580');
  await page.getByTestId('lab-logical').click();
  await expect(page).toHaveURL(/\/lab\/logeffort$/);

  await expect(page.getByTestId('le-answer')).toHaveText('Least delay 14 τ, with an effort of 2.667 in every stage.');
  await expect(page.getByTestId('le-line').nth(5)).toHaveText('Input capacitances, worked back from the load with C = g × b × C(next) ÷ f: 1, 2, 4.');
  await expect(page.getByTestId('le-line').nth(6)).toHaveText('If every gate had the input capacitance of the first, the delay would be 19.33 τ.');
  await both(page, '/lab/logeffort three gates', findings);

  await page.getByTestId('le-example-1').click();
  await expect(page.getByTestId('le-line').nth(7)).toHaveText('2 more inverters at the end would cut the delay to 15 τ.');
  await page.getByTestId('le-example-2').click();
  await expect(page.getByTestId('le-answer')).toHaveText('Least delay 22.54 τ, with an effort of 5.848 in every stage.');
  await expect(page.getByTestId('le-line').nth(1)).toHaveText('Branching: B = 6. Fan-out of the whole path: H = load ÷ input = 60 ÷ 4 = 15.');
  await both(page, '/lab/logeffort branches', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('le-path').fill('inv xor2');
  await expect(page.getByTestId('le-error')).toContainText('"xor2" is not a gate here.');
  await expect(page.getByTestId('le-answer')).toContainText('Least delay 22.54 τ');
  await page.getByTestId('le-path').fill('inv inv');
  await page.getByTestId('le-first').fill('1');
  await page.getByTestId('le-load').fill('16');
  await expect(page.getByTestId('le-error')).toHaveCount(0);
  await expect(page.getByTestId('le-answer')).toHaveText('Least delay 10 τ, with an effort of 4 in every stage.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=logeffort&seed=7');
  const set = practiceSet(7, 5, ['logeffort']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Logical effort');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
