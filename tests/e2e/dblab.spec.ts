import { expect, test } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

// The normalisation lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('normalisation lab: keys, closure, normal form with reasons, minimal cover and decomposition', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('lab-normalisation').click();
  await expect(page).toHaveURL(/\/lab\/normalisation$/);

  // Starting example: R(ABCD), AB → C, B → D has a partial dependency.
  await expect(page.getByTestId('norm-highest')).toHaveText('Highest normal form: 1NF');
  await expect(page.getByTestId('norm-keys')).toHaveText('Candidate key: AB');
  await expect(page.getByTestId('norm-prime')).toHaveText('Prime attributes: AB · Non-prime: CD');
  await expect(page.getByTestId('norm-check-2NF')).toContainText('B → D is a partial dependency');
  await expect(page.getByTestId('norm-closure')).toHaveText('(B)⁺ = BD');
  await expect(page.getByTestId('norm-closure-kind')).toContainText('not a key');
  await page.getByTestId('norm-closure-of').fill('AB');
  await expect(page.getByTestId('norm-closure')).toHaveText('(AB)⁺ = ABCD');
  await expect(page.getByTestId('norm-closure-kind')).toContainText('a candidate key');
  await page.getByTestId('norm-closure-of').fill('ABC');
  await expect(page.getByTestId('norm-closure-kind')).toContainText('a superkey (but not minimal)');
  await page.getByTestId('norm-closure-of').fill('AX');
  await expect(page.getByText('"X" is not one of the attributes (ABCD).')).toBeVisible();
  await expect(page.getByTestId('norm-relation')).toHaveCount(2);
  await expect(page.getByTestId('norm-relation').first()).toContainText('R1(ABC)');
  await expect(page.getByTestId('norm-relation').last()).toContainText('R2(BD)');
  await audit(page, '/lab/normalisation', 'light', findings);

  // 3NF but not BCNF: the BCNF split loses AB → C and says so.
  await page.getByTestId('norm-example-2').click();
  await expect(page.getByTestId('norm-highest')).toHaveText('Highest normal form: 3NF');
  await expect(page.getByTestId('norm-keys')).toHaveText('Candidate keys: AB, AC');
  await expect(page.getByTestId('norm-check-BCNF')).toContainText('C → B: C is not a superkey');
  await expect(page.getByTestId('norm-relation')).toHaveCount(1);
  await page.getByTestId('norm-to-bcnf').click();
  await expect(page.getByTestId('norm-relation')).toHaveCount(2);
  await expect(page.getByTestId('norm-dec-step').last()).toContainText('Not kept by any single relation: AB → C');
  await expect(page.getByTestId('norm-dec-note')).toContainText('a dependency was lost');

  // Named attributes, a transitive dependency, and four keys.
  await page.getByTestId('norm-example-1').click();
  await expect(page.getByTestId('norm-highest')).toHaveText('Highest normal form: 2NF');
  await expect(page.getByTestId('norm-keys')).toHaveText('Candidate key: roll');
  await expect(page.getByTestId('norm-check-3NF')).toContainText('dept → hod: dept is not a superkey and hod is non-prime');
  await page.getByTestId('norm-example-3').click();
  await expect(page.getByTestId('norm-keys')).toHaveText('Candidate keys: A, E, BC, CD');

  // Typed input: a minimal cover, and a mistake keeps the last valid answer.
  await page.getByTestId('norm-attrs').fill('A B C');
  await page.getByTestId('norm-fds').fill('A -> BC\nB -> C\nA -> B\nAB -> C');
  await expect(page.getByTestId('norm-cover-step').last()).toHaveText('Minimal cover: A → B, B → C.');
  await expect(page.getByTestId('norm-highest')).toHaveText('Highest normal form: 2NF');
  await page.getByTestId('norm-fds').fill('A -> BC\nB -> Z');
  await expect(page.getByText('Line 2: "Z" is not one of the attributes (ABC).')).toBeVisible();
  await expect(page.getByTestId('norm-highest')).toHaveText('Highest normal form: 2NF');
  await page.getByTestId('norm-fds').fill('A -> BC');
  await expect(page.getByTestId('norm-highest')).toHaveText('Highest normal form: BCNF');
  await expect(page.getByTestId('norm-dec-step').first()).toHaveText('The relation is already in BCNF, so nothing is split.');
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, '/lab/normalisation', 'dark', findings);
  expect(findings).toEqual([]);
});
