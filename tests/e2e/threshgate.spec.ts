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

test('Threshold gate lab: majority, negative weight, finding weights, XOR, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('majority functions');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 789');
  await page.getByTestId('lab-threshold').click();
  await expect(page).toHaveURL(/\/lab\/threshgate$/);

  await expect(page.getByTestId('tg-answer')).toHaveText('The output is 1 for rows 3, 5, 6, 7. The gate fires when A + B + C ≥ 2.');
  await expect(page.getByTestId('tg-gap')).toHaveText('The largest sum with output 0 is 1 and the smallest with output 1 is 2. The threshold sits between them.');
  await both(page, '/lab/threshgate majority', findings);
  await page.getByTestId('tg-example-2').click();
  await expect(page.getByTestId('tg-answer')).toHaveText('The output is 1 for rows 4, 5, 7. The gate fires when 2A − B + C ≥ 2.');
  await page.getByTestId('tg-example-3').click();
  await expect(page.getByTestId('tg-answer')).toHaveText('One gate is enough: 2A + B + C + D ≥ 3, with weights 2, 1, 1, 1 and threshold 3.');
  await both(page, '/lab/threshgate find', findings);
  await page.getByTestId('tg-example-4').click();
  await expect(page.getByTestId('tg-answer')).toHaveText('No single threshold gate can make this function, whatever the weights.');
  await expect(page.getByTestId('tg-proof-1')).toHaveText('1. The output is 1 for AB = 01 and 10. Added together, their inputs are 1, 1.');
  await expect(page.getByTestId('tg-proof-2')).toHaveText('2. The output is 0 for 00 and 11. Their inputs add up to 1, 1 too.');
  await both(page, '/lab/threshgate xor', findings);
  // Mistakes keep the last answer.
  await page.getByTestId('tg-on').fill('1 9');
  await expect(page.getByTestId('tg-error')).toHaveText('Row numbers go from 0 to 3 with 2 inputs. Showing the last answer that worked.');
  await expect(page.getByTestId('tg-answer')).toContainText('No single threshold gate');
  await page.getByTestId('tg-on').fill('0 1 2');
  await expect(page.getByTestId('tg-error')).toHaveCount(0);
  await expect(page.getByTestId('tg-answer')).toHaveText('One gate is enough: −A − B ≥ −1, with weights −1, −1 and threshold −1.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=threshgate&seed=7');
  const set = practiceSet(7, 5, ['threshgate']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Threshold gates');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
