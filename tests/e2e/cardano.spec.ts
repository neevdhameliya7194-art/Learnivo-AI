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

test('Cardano lab: one, three and repeated roots, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('solve a cubic exactly');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 812');
  await page.getByTestId('lab-cardano’s').click();
  await expect(page).toHaveURL(/\/lab\/cardano$/);

  await expect(page.getByTestId('cd-answer')).toHaveText('One real root: x = 2. The other two are −1 ± 3i.');
  await expect(page.getByTestId('cd-equation')).toHaveText('x³ + 6x − 20 = 0');
  await expect(page.getByTestId('cd-step-2')).toHaveText('3. R = (q/2)² + (p/3)³ = 108.');
  await both(page, '/lab/cardano one root', findings);
  await page.getByTestId('cd-example-1').click();
  await expect(page.getByTestId('cd-answer')).toHaveText('Three real roots: x = 1, 2 and 3.');
  await expect(page.getByTestId('cd-equation')).toHaveText('x³ − 6x² + 11x − 6 = 0');
  await both(page, '/lab/cardano three roots', findings);
  await page.getByTestId('cd-example-2').click();
  await expect(page.getByTestId('cd-answer')).toHaveText('x = 1 counts twice, and x = −2 once.');
  // Mistakes keep the last answer.
  await page.getByTestId('cd-a').fill('0');
  await expect(page.getByTestId('cd-error')).toHaveText('a cannot be 0: without x³ the equation is not a cubic. Showing the last answer that worked.');
  await expect(page.getByTestId('cd-answer')).toContainText('x = 1 counts twice');
  await page.getByTestId('cd-a').fill('1');
  await page.getByTestId('cd-c').fill('-15');
  await page.getByTestId('cd-d').fill('-4');
  await expect(page.getByTestId('cd-error')).toHaveCount(0);
  await expect(page.getByTestId('cd-answer')).toHaveText('Three real roots: x = −3.732, −0.2679 and 4.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=cardano&seed=7');
  const set = practiceSet(7, 5, ['cardano']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Cubic equations by Cardano');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
