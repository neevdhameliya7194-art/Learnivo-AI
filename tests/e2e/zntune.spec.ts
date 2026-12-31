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

test('Ziegler–Nichols lab: step test, steady swing, loops, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('ziegler');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 795');
  await page.getByTestId('lab-ziegler–nichols').click();
  await expect(page).toHaveURL(/\/lab\/zntune$/);

  await expect(page.getByTestId('zn-answer')).toHaveText('PID controller: Kp = 3, Ti = 2 s, Td = 0.5 s.');
  await expect(page.getByTestId('zn-loop')).toHaveText('Highest value 1.606, which is 61% above the final value 1.');
  await expect(page.getByTestId('zn-limit')).toHaveText('With P control alone this plant would swing for ever at Ku = 4.251, with the period Tu = 3.721 s. The other experiment would find these two numbers.');
  await both(page, '/lab/zntune step test', findings);
  await page.getByTestId('zn-kind-0').click();
  await expect(page.getByTestId('zn-answer')).toHaveText('P controller: Kp = 2.5.');
  await expect(page.getByTestId('zn-loop')).toContainText('P control alone never reaches the set point');
  await page.getByTestId('zn-kind-1').click();
  await expect(page.getByTestId('zn-answer')).toHaveText('PI controller: Kp = 2.25, Ti = 3.333 s.');
  await page.getByTestId('zn-example-1').click();
  await expect(page.getByTestId('zn-answer')).toHaveText('PI controller: Kp = 11.25, Ti = 10 s.');
  await both(page, '/lab/zntune furnace', findings);
  await page.getByTestId('zn-mode-swing').click();
  await expect(page.getByTestId('zn-answer')).toHaveText('PI controller: Kp = 3.6, Ti = 3 s.');
  await expect(page.getByTestId('zn-loop')).toHaveCount(0);
  await expect(page.getByTestId('zn-how')).toContainText('At Ku = 8 the output swings with the same height for ever, around a value a little below the set point.');
  await page.getByTestId('zn-kind-2').click();
  await expect(page.getByTestId('zn-answer')).toHaveText('PID controller: Kp = 4.8, Ti = 1.8 s, Td = 0.45 s.');
  await both(page, '/lab/zntune swing', findings);
  // Mistakes keep the last answer.
  await page.getByTestId('zn-p0').fill('0');
  await expect(page.getByTestId('zn-error')).toHaveText('The gain Ku is a number from 0.01 to 1000. Showing the last answer that worked.');
  await expect(page.getByTestId('zn-answer')).toContainText('Kp = 4.8');
  await page.getByTestId('zn-p0').fill('10');
  await expect(page.getByTestId('zn-error')).toHaveCount(0);
  await expect(page.getByTestId('zn-answer')).toContainText('Kp = 6,');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=zntune&seed=7');
  const set = practiceSet(7, 5, ['zntune']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Ziegler–Nichols tuning');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
