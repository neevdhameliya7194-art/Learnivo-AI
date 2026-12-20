import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Cayley–Hamilton lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Cayley–Hamilton lab: the check, inverse, powers, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('cayley–hamilton');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 429');
  await page.getByTestId('lab-cayley–hamilton').click();
  await expect(page).toHaveURL(/\/lab\/cayley$/);

  await expect(page.getByTestId('ch-answer')).toHaveText('A³ − 6A² + 9A − 4I = 0; A⁻¹ = [0.75 0.25 −0.25; 0.25 0.75 0.25; −0.25 0.25 0.75]; A^4 = [86 −85 85; −85 86 −85; 85 −85 86].');
  await expect(page.getByTestId('ch-line').nth(3)).toHaveText('Cayley–Hamilton: A³ − 6A² + 9A − 4I = [0 0 0; 0 0 0; 0 0 0], the zero matrix');
  await expect(page.getByTestId('ch-line').nth(4)).toHaveText('Multiply by A⁻¹: A⁻¹ = (A² − 6A + 9I) ÷ 4 = (1/4) [3 1 −1; 1 3 1; −1 1 3]');
  await expect(page.getByTestId('ch-line').nth(5)).toHaveText('λ^4 ÷ (λ³ − 6λ² + 9λ − 4) leaves the remainder 27λ² − 50λ + 24, so A^4 = 27A² − 50A + 24I = [86 −85 85; −85 86 −85; 85 −85 86]');
  await expect(page.getByTestId('ch-inverse')).toContainText('0.75');
  await both(page, '/lab/cayley 3x3', findings);

  await page.getByTestId('ch-example-1').click();
  await expect(page.getByTestId('ch-answer')).toHaveText('A² − 5A − 2I = 0; A⁻¹ = [−2 1; 1.5 −0.5]; A^5 = [1069 1558; 2337 3406].');
  await expect(page.getByTestId('ch-line').nth(4)).toHaveText('λ^5 ÷ (λ² − 5λ − 2) leaves the remainder 779λ + 290, so A^5 = 779A + 290I = [1069 1558; 2337 3406]');
  await page.getByTestId('ch-example-2').click();
  await expect(page.getByTestId('ch-line').nth(4)).toHaveText('Multiply by A⁻¹: A⁻¹ = (A² − 3A − I) ÷ −9 = −(1/9) [0 −3 −3; −3 −2 7; −3 1 1]');
  await page.getByTestId('ch-example-3').click();
  await expect(page.getByTestId('ch-answer')).toHaveText('A² − 5A = 0; A is singular; A^3 = [25 50; 50 100].');
  await expect(page.getByTestId('ch-inverse')).toHaveCount(0);
  await both(page, '/lab/cayley singular', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ch-power').fill('13');
  await expect(page.getByTestId('ch-error')).toHaveText('The power n must be a whole number from 2 to 12. Showing the last answer that worked.');
  await expect(page.getByTestId('ch-answer')).toHaveText('A² − 5A = 0; A is singular; A^3 = [25 50; 50 100].');
  await page.getByTestId('ch-power').fill('3');
  await page.getByTestId('ch-matrix').fill('1 2\n3');
  await expect(page.getByTestId('ch-error')).toHaveText('The matrix must be square: 2 rows need 2 numbers in every row. Showing the last answer that worked.');
  await page.getByTestId('ch-matrix').fill('4 1\n-2 1');
  await page.getByTestId('ch-power').fill('6');
  await expect(page.getByTestId('ch-error')).toHaveCount(0);
  await expect(page.getByTestId('ch-answer')).toHaveText('A² − 5A + 6I = 0; A⁻¹ = [0.1667 −0.1667; 0.3333 0.6667]; A^6 = [1394 665; −1330 −601].');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=cayley&seed=7');
  const set = practiceSet(7, 5, ['cayley']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Cayley–Hamilton theorem');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
