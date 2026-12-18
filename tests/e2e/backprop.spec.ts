import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The backpropagation lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Backpropagation lab: forward pass, deltas, weight updates, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('backpropagation');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 358');
  await page.getByTestId('lab-backpropagation').click();
  await expect(page).toHaveURL(/\/lab\/backprop$/);

  await expect(page.getByTestId('bp-answer')).toHaveText('o = 0.6903 for target 0.5; δo = −0.04068. After one step the error falls from 0.0181 to 0.01492.');
  await expect(page.getByTestId('bp-steps')).toContainText('Output weights: v1 = 0.3 + 1×(−0.04068)×0.6803 = 0.2723, v2 = 0.873, bias c = −0.04068.');
  await expect(page.getByTestId('bp-weights')).toHaveText('x1→h1 0.1 → 0.09907; x2→h1 0.8 → 0.7976; x1→h2 0.4 → 0.3971; x2→h2 0.6 → 0.5926; h1→o 0.3 → 0.2723; h2→o 0.9 → 0.873.');
  await both(page, '/lab/backprop textbook', findings);
  await page.getByTestId('bp-after').click();
  await both(page, '/lab/backprop after the step', findings);

  await page.getByTestId('bp-example-2').click();
  await expect(page.getByTestId('bp-answer')).toHaveText('o = 0.2906 for target 0; δo = −0.05991. After one step the error falls from 0.04223 to 0.01764.');
  await expect(page.getByTestId('bp-steps')).toContainText('Hidden: net₁ = 2×1 + 2×1 + (−1) = 3, h1 = σ(3) = 0.9526; net₂ = −1, h2 = 0.2689.');

  // Mistakes keep the last answer.
  await page.getByTestId('bp-t').fill('1.5');
  await expect(page.getByTestId('bp-error')).toContainText('The target must be between 0 and 1, because a sigmoid output never leaves that range.');
  await expect(page.getByTestId('bp-answer')).toContainText('o = 0.2906 for target 0;');
  await page.getByTestId('bp-t').fill('1');
  await expect(page.getByTestId('bp-error')).toHaveCount(0);
  await expect(page.getByTestId('bp-answer')).toContainText('o = 0.2906 for target 1;');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=backprop&seed=7');
  const set = practiceSet(7, 5, ['backprop']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Backpropagation step');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
