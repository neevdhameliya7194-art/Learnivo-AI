import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The group theory lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('groups modulo n lab: orders, generators, subgroups, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('cayley');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 2 of 397');
  await page.getByTestId('lab-groups').click();
  await expect(page).toHaveURL(/\/lab\/zgroup$/);

  const lines = page.getByTestId('zg-line');
  await expect(page.getByTestId('zg-answer')).toHaveText('Z₁₂ has order 12 and is cyclic with 4 generators; 8 has order 3.');
  await expect(lines.nth(4)).toHaveText('⟨8⟩: 1·8 = 8, 2·8 = 4, 3·8 = 0, so ⟨8⟩ = {0, 4, 8} and 8 has order 3; its inverse is 4 (8 + 4 ≡ 0).');
  await expect(lines.nth(5)).toHaveText('Cyclic subgroups: ⟨0⟩ = {0}; ⟨6⟩ = {0, 6}; ⟨4⟩ = {0, 4, 8}; ⟨3⟩ = {0, 3, 6, 9}; ⟨2⟩ = {0, 2, 4, 6, 8, 10}; ⟨1⟩ = {0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11}.');
  await expect(page.getByTestId('zg-table')).toBeVisible();
  await both(page, '/lab/zgroup Z12', findings);

  await page.getByTestId('zg-example-1').click();
  await expect(page.getByTestId('zg-answer')).toHaveText('Z₇* has order 6 and is cyclic with 2 generators; 3 has order 6.');
  await expect(lines.nth(3)).toHaveText('Z₇* is cyclic: its 2 generators are 3, 5 (the primitive roots mod 7).');
  await expect(lines.nth(4)).toHaveText('⟨3⟩: 3¹ = 3, 3² = 2, 3³ = 6, 3⁴ = 4, 3⁵ = 5, 3⁶ = 1, so ⟨3⟩ = {1, 2, 3, 4, 5, 6} and 3 has order 6; its inverse is 5 (3 × 5 ≡ 1).');
  await page.getByTestId('zg-example-2').click();
  await expect(page.getByTestId('zg-answer')).toHaveText('Z₈* has order 4 and is not cyclic; 3 has order 2.');
  await page.getByTestId('zg-example-3').click();
  await expect(page.getByTestId('zg-answer')).toHaveText('Z₁₅* has order 8 and is not cyclic; 2 has order 4.');
  await expect(lines.nth(3)).toHaveText('Z₁₅* is not cyclic: no element has order 8; the largest order is 4.');
  await both(page, '/lab/zgroup Z15*', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('zg-a').fill('6');
  await expect(page.getByTestId('zg-error')).toContainText('6 is not in Z₁₅*: gcd(6, 15) = 3, so it has no inverse mod 15. Pick a number coprime to 15.');
  await expect(page.getByTestId('zg-answer')).toHaveText('Z₁₅* has order 8 and is not cyclic; 2 has order 4.');
  await page.getByTestId('zg-n').fill('61');
  await expect(page.getByTestId('zg-error')).toContainText('Use a modulus from 2 to 60.');
  await page.getByTestId('zg-n').fill('20');
  await page.getByTestId('zg-op-add').click();
  await expect(page.getByTestId('zg-error')).toHaveCount(0);
  await expect(page.getByTestId('zg-answer')).toHaveText('Z₂₀ has order 20 and is cyclic with 8 generators; 6 has order 10.');
  await expect(page.getByTestId('zg-table')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=zgroup&seed=7');
  const set = practiceSet(7, 5, ['zgroup']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Order of a group element');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
