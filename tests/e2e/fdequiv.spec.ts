import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The FD equivalence lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('FD equivalence lab: closures both ways, covers, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('fd sets');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 419');
  await page.getByTestId('lab-equivalent').click();
  await expect(page).toHaveURL(/\/lab\/fdequiv$/);

  await expect(page.getByTestId('fe-answer')).toHaveText('F and G are equivalent: each set implies every dependency of the other, so F⁺ = G⁺.');
  await expect(page.getByTestId('fe-covers')).toHaveText('F covers G: yes. G covers F: yes.');
  await expect(page.getByTestId('lab-note')).toHaveText('1. A → CD from G: (A)⁺ under F = ACD, which contains CD, so F implies it.');
  await expect(page.getByTestId('fe-steps')).toHaveText('Start with A. A → C: A is in the set, so add C → AC. AC → D: AC is in the set, so add D → ACD.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('2. E → AH from G: (E)⁺ under F = ACDEH, which contains AH, so F implies it.');
  await expect(page.getByTestId('fe-table')).toContainText('ACDEH');
  await both(page, '/lab/fdequiv equivalent', findings);

  await page.getByTestId('fe-example-2').click();
  await expect(page.getByTestId('fe-answer')).toHaveText('Neither set covers the other: F cannot derive D → A and G cannot derive B → C, C → D.');
  await expect(page.getByTestId('fe-covers')).toHaveText('F covers G: no. G covers F: no.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('2. D → A from G: (D)⁺ under F = D, which lacks A, so F does not imply it.');
  await both(page, '/lab/fdequiv neither', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('fe-g').fill('A -> Z');
  await expect(page.getByTestId('fe-error')).toContainText('G: Line 1: "Z" is not one of the attributes (ABCD).');
  await expect(page.getByTestId('fe-answer')).toContainText('Neither set covers the other');
  await page.getByTestId('fe-example-0').click();
  await page.getByTestId('fe-g').fill('A -> CD\nE -> AH\nC -> A');
  await expect(page.getByTestId('fe-error')).toHaveCount(0);
  await expect(page.getByTestId('fe-answer')).toHaveText('G covers F, but F does not cover G (F cannot derive C → A), so they are not equivalent.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=fdequiv&seed=7');
  const set = practiceSet(7, 5, ['fdequiv']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Equivalent FD sets');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
