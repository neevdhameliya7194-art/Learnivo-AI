import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The theories of failure lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Theories of failure lab: five theories, pure shear, a shaft, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('tresca');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 516');
  await page.getByTestId('lab-theories').click();
  await expect(page).toHaveURL(/\/lab\/failtheory$/);

  await expect(page.getByTestId('ft-answer')).toHaveText('σ1 = 112.1 MPa, σ2 = −32.11 MPa (σ3 = 0). Factor of safety 1.906 by von Mises and 1.733 by Tresca; the smallest of the five is 1.733 (Tresca), so the part meets the required 1.5 by every theory.');
  await expect(page.getByTestId('ft-principal')).toHaveText('Principal stresses: σ1 = 112.1 MPa, σ2 = −32.11 MPa; largest shear stress 72.11 MPa.');
  await expect(page.getByTestId('ft-table')).toContainText('131.1');
  await both(page, '/lab/failtheory tension and shear', findings);

  await page.getByTestId('ft-example-1').click();
  await expect(page.getByTestId('ft-answer')).toHaveText('σ1 = 100 MPa, σ2 = −100 MPa (σ3 = 0). Factor of safety 1.732 by von Mises and 1.5 by Tresca; the smallest of the five is 1.5 (Tresca), so the part fails the required 2 by Tresca, Haigh and von Mises.');
  await expect(page.getByTestId('ft-table')).toContainText('NO');

  await page.getByTestId('ft-example-3').click();
  await expect(page.getByTestId('ft-answer')).toHaveText('Least shaft diameter for n = 2: 43.67 mm by von Mises and 44.36 mm by Tresca; the largest of the five is 44.36 mm (Tresca).');
  await expect(page.getByTestId('ft-table')).toContainText('42.83');
  await both(page, '/lab/failtheory shaft', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ft-nu').fill('0.7');
  await expect(page.getByTestId('ft-error')).toHaveText("Poisson's ratio ν is between 0 and 0.5 (about 0.3 for steel). Showing the last answer that worked.");
  await expect(page.getByTestId('ft-answer')).toContainText('44.36 mm (Tresca)');
  await page.getByTestId('ft-nu').fill('0.3');
  await page.getByTestId('ft-mode-stress').click();
  await page.getByTestId('ft-a').fill('200');
  await page.getByTestId('ft-b').fill('0');
  await page.getByTestId('ft-c').fill('');
  await page.getByTestId('ft-sy').fill('250');
  await page.getByTestId('ft-n').fill('1.5');
  await expect(page.getByTestId('ft-error')).toHaveCount(0);
  await expect(page.getByTestId('ft-answer')).toHaveText('σ1 = 200 MPa, σ2 = 0 MPa (σ3 = 0). Factor of safety 1.25 by von Mises and 1.25 by Tresca; the smallest of the five is 1.25 (Rankine), so the part fails the required 1.5 by every theory.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=failtheory&seed=7');
  const set = practiceSet(7, 5, ['failtheory']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Theories of failure');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
