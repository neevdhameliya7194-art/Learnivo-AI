import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The mesh analysis lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Mesh analysis lab: KVL, Cramer, power balance, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('cramer');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 325');
  await page.getByTestId('lab-mesh').click();
  await expect(page).toHaveURL(/\/lab\/mesh$/);

  // Two meshes: [6 −2; −2 4]·I = [10; 0] gives I1 = 2 A and I2 = 1 A.
  await expect(page.getByTestId('mesh-answer')).toHaveText('I1 = 2 A, I2 = 1 A clockwise. Δ = 20; the sources deliver 20 W.');
  await expect(page.getByTestId('mesh-step-1')).toHaveText('1. KVL round each mesh (rises from sources = drops in resistors): Mesh 1: 6·I1 − 2·I2 = 10; Mesh 2: −2·I1 + 4·I2 = 0.');
  await expect(page.getByTestId('mesh-step-2')).toHaveText("2. Cramer's rule: Δ = 20; Δ1 = 40, Δ2 = 20.");
  await expect(page.getByTestId('mesh-step-3')).toHaveText('3. Ik = Δk / Δ: I1 = 40 / 20 = 2 A, I2 = 20 / 20 = 1 A.');
  await expect(page.getByTestId('mesh-step-4')).toHaveText('4. Power check: the sources deliver 20 + 0 = 20 W and the resistors use 20 W.');
  await expect(page.getByTestId('mesh-branches')).toContainText('S1 (meshes 1 and 2)');
  await both(page, '/lab/mesh two meshes', findings);

  await page.getByTestId('mesh-example-1').click();
  await expect(page.getByTestId('mesh-answer')).toHaveText('I1 = 2 A, I2 = 1 A, I3 = 0 A clockwise. Δ = 1500; the sources deliver 40 W.');
  await expect(page.getByTestId('mesh-step-1')).toContainText('Mesh 2: −5·I1 + 20·I2 − 5·I3 = 10; Mesh 3: −5·I2 + 10·I3 = −5.');
  await page.getByTestId('mesh-example-3').click();
  await expect(page.getByTestId('mesh-answer')).toHaveText('I1 = 5.034 A, I2 = 2.712 A, I3 = 2.197 A, I4 = 3.148 A clockwise. Δ = 6160; the sources deliver 158.6 W.');
  await expect(page.getByTestId('mesh-step-2')).toHaveText("2. Cramer's rule: Δ = 6160; Δ1 = 31008, Δ2 = 16704, Δ3 = 13536, Δ4 = 19392.");
  await both(page, '/lab/mesh four meshes', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('mesh-shared').fill('6, 6');
  await expect(page.getByTestId('mesh-error')).toHaveText('Give 3 shared resistances, one between each pair of neighbouring meshes. Showing the last answer that worked.');
  await expect(page.getByTestId('mesh-answer')).toContainText('I4 = 3.148 A');
  await page.getByTestId('mesh-v').fill('12, 6');
  await page.getByTestId('mesh-own').fill('0, 0');
  await page.getByTestId('mesh-shared').fill('6');
  await expect(page.getByTestId('mesh-error')).toContainText('At least one own resistance must be above 0');
  await page.getByTestId('mesh-own').fill('2, 3');
  await expect(page.getByTestId('mesh-error')).toHaveCount(0);
  await expect(page.getByTestId('mesh-answer')).toHaveText('I1 = 4 A, I2 = 3.333 A clockwise. Δ = 36; the sources deliver 68 W.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=mesh&seed=7');
  const set = practiceSet(7, 5, ['mesh']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Mesh analysis');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
