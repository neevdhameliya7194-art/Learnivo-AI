import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The canonical signed digit lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('canonical signed digit lab: recoding, terms, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('canonical signed');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 708');
  await page.getByTestId('lab-canonical').click();
  await expect(page).toHaveURL(/\/lab\/csdmul$/);

  await expect(page.getByTestId('cs-answer')).toHaveText('231x = (x << 8) − (x << 5) + (x << 3) − x: 3 adders instead of 5. For x = 5 that is 1155.');
  await expect(page.getByTestId('lab-note')).toHaveText('231 leaves 3 when divided by 4: digit −1, and (231 + 1)/2 = 116.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('116 is even: digit 0, and 116/2 = 58.');
  await both(page, '/lab/csdmul part', findings);
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('cs-terms')).toContainText('1280');
  await expect(page.getByTestId('cs-compare')).toContainText('Binary');
  await page.getByTestId('cs-example-3').click();
  await expect(page.getByTestId('cs-answer')).toHaveText('4095x = (x << 12) − x: 1 adder instead of 11. For x = 10 that is 40950.');
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/csdmul long', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('cs-constant').fill('0');
  await expect(page.getByTestId('cs-error')).toContainText('The constant is a whole number from 1 to 65535.');
  await expect(page.getByTestId('cs-answer')).toContainText('4095x =');
  await page.getByTestId('cs-example-2').click();
  await expect(page.getByTestId('cs-error')).toHaveCount(0);
  await expect(page.getByTestId('cs-answer')).toHaveText('85x = (x << 6) + (x << 4) + (x << 2) + x: 3 adders, the same as plain binary. For x = 3 that is 255.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=csdmul&seed=7');
  const set = practiceSet(7, 5, ['csdmul']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Canonical signed digits');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
