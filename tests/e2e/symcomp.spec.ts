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

test('Symmetrical components lab: unbalanced, balanced, faults, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('fortescue');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 575');
  await page.getByTestId('lab-symmetrical').click();
  await expect(page).toHaveURL(/\/lab\/symcomp$/);

  await expect(page.getByTestId('sym-answer')).toHaveText('V₀ = 95.43∠24°, V₁ = 180.6∠4.7°, V₂ = 65.2∠−124.8°.');
  await expect(page.getByTestId('sym-line').nth(3)).toHaveText('Unbalance = V₂/V₁ = 36.1%.');
  await expect(page.getByTestId('sym-check')).toHaveCount(3);
  await both(page, '/lab/symcomp unbalanced', findings);

  await page.getByTestId('sym-example-2').click();
  await expect(page.getByTestId('sym-answer')).toHaveText('I₀ = 4∠0°, I₁ = 4∠0°, I₂ = 4∠0°.');
  await expect(page.getByTestId('sym-line').nth(4)).toHaveText('Current in the neutral = Ia + Ib + Ic = 3I₀ = 12∠0°.');
  await both(page, '/lab/symcomp fault', findings);
  await page.getByTestId('sym-example-3').click();
  await expect(page.getByTestId('sym-answer')).toHaveText('I₀ = 0, I₁ = 5.774∠−30°, I₂ = 5.774∠30°.');

  // Mistakes keep the last answer.
  await page.getByTestId('sym-angle-1').fill('800');
  await expect(page.getByTestId('sym-error')).toHaveText('The angle of phase b must be from −720° to 720°. Showing the last answer that worked.');
  await expect(page.getByTestId('sym-answer')).toHaveText('I₀ = 0, I₁ = 5.774∠−30°, I₂ = 5.774∠30°.');
  await page.getByTestId('sym-example-1').click();
  await expect(page.getByTestId('sym-error')).toHaveCount(0);
  await expect(page.getByTestId('sym-answer')).toHaveText('V₀ = 0, V₁ = 230∠0°, V₂ = 0.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=symcomp&seed=7');
  const set = practiceSet(7, 5, ['symcomp']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Symmetrical components');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
