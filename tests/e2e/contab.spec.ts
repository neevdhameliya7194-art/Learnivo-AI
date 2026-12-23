import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The contingency table lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Contingency table lab: 2 × 2 with and without Yates, 3 × 3, significance levels, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('contingency');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 583');
  await page.getByTestId('lab-contingency').click();
  await expect(page).toHaveURL(/\/lab\/contab$/);

  await expect(page.getByTestId('ct-answer')).toHaveText("χ² = 8 with 1 degree of freedom (p = 0.0047): reject independence at 5%. Cramér's V = 0.2582.");
  await expect(page.getByTestId('ct-step-2')).toHaveText('Expected count E = row total × column total ÷ N, for example E₁₁ = 60 × 75 ÷ 120 = 37.5.');
  await expect(page.getByTestId('ct-step-4')).toHaveText('2 × 2 shortcut: χ² = N(ad − bc)² ÷ (R₁R₂C₁C₂) = 120 × (45 × 30 − 15 × 30)² ÷ (60 × 60 × 75 × 45) = 8.');
  await page.getByTestId('ct-yates').click();
  await expect(page.getByTestId('ct-answer')).toHaveText("χ² = 6.969 with 1 degree of freedom (p = 0.0083): reject independence at 5%. Cramér's V = 0.2582.");
  await expect(page.getByTestId('ct-step-3')).toHaveText("With Yates' correction: χ² = Σ(|O − E| − 0.5)² ÷ E = 1.307 + 2.178 + 1.307 + 2.178 = 6.969 (without it 8).");
  await both(page, '/lab/contab 2 by 2', findings);

  await page.getByTestId('ct-example-2').click();
  await expect(page.getByTestId('ct-answer')).toHaveText("χ² = 16.8 with 4 degrees of freedom (p = 0.0021): reject independence at 5%. Cramér's V = 0.2646.");
  await page.getByTestId('ct-alpha-1').click();
  await expect(page.getByTestId('ct-step-4')).toHaveText('Degrees of freedom = (rows − 1)(columns − 1) = (3 − 1)(3 − 1) = 4. Critical value at 1%: 13.277. p = 0.0021.');
  await expect(page.getByTestId('ct-answer')).toContainText('reject independence at 1%');
  await page.getByTestId('ct-example-3').click();
  await expect(page.getByTestId('ct-step-8')).toHaveText("Warning: 2 cells have expected counts below 5, so the chi-square approximation is rough; Yates' correction or Fisher's exact test is safer.");
  await both(page, '/lab/contab small counts', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ct-table').fill('1 2; 3 4 5');
  await expect(page.getByTestId('ct-error')).toHaveText('Every row needs the same number of counts: row 1 has 2, row 2 has 3. Showing the last answer that worked.');
  await expect(page.getByTestId('ct-answer')).toContainText('χ² = 2.025');
  await page.getByTestId('ct-yates').click();
  await page.getByTestId('ct-table').fill('10 20; 30 60');
  await expect(page.getByTestId('ct-error')).toHaveCount(0);
  await expect(page.getByTestId('ct-answer')).toHaveText("χ² = 0 with 1 degree of freedom (p = 1.0000): do not reject independence at 1%. Cramér's V = 0.");

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=contab&seed=7');
  const set = practiceSet(7, 5, ['contab']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Chi-square test of independence');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
