import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The lossless join lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Lossless join lab: tableau chase, two-relation rule, preservation, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('tableau');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 507');
  await page.getByTestId('lab-lossless').click();
  await expect(page).toHaveURL(/\/lab\/lossless$/);

  await expect(page.getByTestId('lj-answer')).toHaveText('Lossless: row 2 of the tableau becomes all a. Dependency preserving.');
  await expect(page.getByTestId('lj-binary')).toHaveText('Two-relation rule: R1 ∩ R2 = A and (A)⁺ = AB, which contains all of R1, so the common attributes are a key of it: lossless.');
  await expect(page.getByTestId('lab-note')).toHaveText('Start: each row has a where its relation has the attribute, and b with its own row number elsewhere.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('1. A → B: rows 1 and 2 agree on A, so B: b2 becomes a. Row 2 is all a: lossless.');
  await both(page, '/lab/lossless common key', findings);

  await page.getByTestId('lj-example-1').click();
  await expect(page.getByTestId('lj-answer')).toHaveText('Lossy: no row of the tableau becomes all a. Not dependency preserving: AB → C, D → A are lost.');
  await expect(page.getByTestId('lj-binary')).toHaveText('Two-relation rule: R1 ∩ R2 = B and (B)⁺ = B, which contains neither R1 nor R2: lossy.');
  await expect(page.getByTestId('lab-note')).toHaveText('Start: each row has a where its relation has the attribute, and b with its own row number elsewhere. No dependency changes anything. Nothing else changes and no row is all a: lossy.');
  await expect(page.getByTestId('lj-check').first()).toHaveText('✗ From AB the projections only reach AB; C is not reached: lost.');

  await page.getByTestId('lj-example-2').click();
  await expect(page.getByTestId('lj-answer')).toHaveText('Lossless: row 3 of the tableau becomes all a. Not dependency preserving: A → C, B → C, CE → A are lost.');
  await expect(page.getByTestId('lj-binary')).toHaveCount(0);
  for (let i = 0; i < 7; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('7. DE → C: rows 3 and 4 agree on DE, so C: b1 becomes a.');
  await expect(page.getByTestId('lj-table')).toContainText('R4(C, D, E)');
  await both(page, '/lab/lossless five relations', findings);

  await page.getByTestId('lj-example-3').click();
  await expect(page.getByTestId('lj-check').nth(3)).toHaveText('✓ No single relation holds D → A, but following the projections from D reaches ABCD, which includes A: preserved.');

  // Mistakes keep the last answer.
  await page.getByTestId('lj-rels').fill('AB; BX');
  await expect(page.getByTestId('lj-error')).toHaveText('Relation 2: "X" is not one of the attributes (ABCD). Showing the last answer that worked.');
  await expect(page.getByTestId('lj-answer')).toHaveText('Lossless: row 1 of the tableau becomes all a. Dependency preserving.');
  await page.getByTestId('lj-rels').fill('AB; BC');
  await expect(page.getByTestId('lj-error')).toContainText('D is missing.');
  await page.getByTestId('lj-rels').fill('AB; BCD');
  await expect(page.getByTestId('lj-error')).toHaveCount(0);
  await expect(page.getByTestId('lj-answer')).toHaveText('Lossless: row 1 of the tableau becomes all a. Dependency preserving.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=lossless&seed=7');
  const set = practiceSet(7, 5, ['lossless']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Lossless join decomposition');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
