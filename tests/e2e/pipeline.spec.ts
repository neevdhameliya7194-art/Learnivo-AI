import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The pipelining lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('pipelining lab: speedup, stalls, Amdahl, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-tag-computer-organisation').click();
  await page.getByTestId('lab-pipelining').click();
  await expect(page).toHaveURL(/\/lab\/pipeline$/);

  await expect(page.getByTestId('pipe-answer')).toHaveText('Speedup = 3.934');
  await expect(page.getByTestId('pipe-step')).toHaveCount(5);
  await expect(page.getByTestId('pipe-step').nth(1)).toHaveText('2. Clock cycle = slowest stage + latch delay = 10 + 1 = 11 ns.');
  await expect(page.getByTestId('pipe-note')).toContainText('approaches 45 ÷ 11 = 4.091');
  await both(page, '/lab/pipeline speedup', findings);
  await page.getByTestId('pipe-example-1').click();
  await expect(page.getByTestId('pipe-answer')).toHaveText('Speedup = 3.988');
  // A mistake keeps the last answer.
  await page.getByTestId('pipe-delays').fill('10');
  await expect(page.getByTestId('pipe-error')).toContainText('A pipeline needs at least 2 stages.');
  await expect(page.getByTestId('pipe-answer')).toHaveText('Speedup = 3.988');

  await page.getByTestId('pipe-tab-stalls').click();
  await expect(page.getByTestId('pipe-answer')).toHaveText('Average CPI = 1.6; speedup over no pipeline = 3.125');
  await page.getByTestId('stall-fraction').fill('0');
  await expect(page.getByTestId('pipe-answer')).toHaveText('Average CPI = 1; speedup over no pipeline = 5');
  await both(page, '/lab/pipeline stalls', findings);

  await page.getByTestId('pipe-tab-amdahl').click();
  await expect(page.getByTestId('pipe-answer')).toHaveText('Overall speedup = 1.563');
  await expect(page.getByTestId('pipe-note')).toContainText('can never pass 1 ÷ 0.6 = 1.667');
  await page.getByTestId('amdahl-factor').fill('0.5');
  await expect(page.getByTestId('pipe-error')).toContainText('The improvement factor must be 1 or more.');
  await both(page, '/lab/pipeline amdahl', findings);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=pipeline&seed=6');
  const set = practiceSet(6, 5, ['pipeline']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Pipeline speedup');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
