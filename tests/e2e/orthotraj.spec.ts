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

test('orthogonal trajectories lab: families, steps, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('orthogonal trajectories');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 825');
  await page.getByTestId('lab-orthogonal').click();
  await expect(page).toHaveURL(/\/lab\/orthotraj$/);

  await expect(page.getByTestId('ot-answer')).toHaveText('At (1, 2), y = 2x² meets x² + 2y² = 9 at a right angle. Slopes 4 and −0.25, product −1.');
  await expect(page.getByTestId('ot-step-2')).toHaveText('3. Separate: 2y dy = −x dx. Integrate: x² + 2y² = k.');
  await both(page, '/lab/orthotraj parabolas', findings);
  await page.getByTestId('ot-example-2').click();
  await expect(page.getByTestId('ot-answer')).toContainText('y = 2x⁻¹ meets x² − y² = 3 at a right angle.');
  await both(page, '/lab/orthotraj hyperbolas', findings);
  await page.getByTestId('ot-example-3').click();
  await expect(page.getByTestId('ot-answer')).toContainText('y = 1.213·e^(0.5x) meets y² = 8 − 4x');
  await both(page, '/lab/orthotraj exponentials', findings);
  await page.getByTestId('ot-example-4').click();
  await expect(page.getByTestId('ot-p')).toHaveCount(0);
  await expect(page.getByTestId('ot-answer')).toContainText('x² + y² = 3.333x meets x² + y² = 10y');
  await both(page, '/lab/orthotraj circles', findings);
  // Mistakes keep the last answer.
  await page.getByTestId('ot-y').fill('0');
  await expect(page.getByTestId('ot-error')).toHaveText('Choose a point with y different from 0. Showing the last answer that worked.');
  await expect(page.getByTestId('ot-answer')).toContainText('x² + y² = 10y');
  await page.getByTestId('ot-y').fill('3');
  await expect(page.getByTestId('ot-error')).toHaveCount(0);
  await expect(page.getByTestId('ot-answer')).toContainText('One tangent is level and the other is vertical.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=orthotraj&seed=7');
  const set = practiceSet(7, 5, ['orthotraj']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Orthogonal trajectories');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
