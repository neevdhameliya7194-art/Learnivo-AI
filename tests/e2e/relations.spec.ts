import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The relations lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('relations lab: equivalence, partial order, closures of a chain, strict order, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('antisymmetric');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 128');
  await page.getByTestId('lab-relations').click();
  await expect(page).toHaveURL(/\/lab\/relations$/);

  await expect(page.getByTestId('relations-answer')).toHaveText('An equivalence relation (reflexive, symmetric and transitive) with 2 equivalence classes.');
  await expect(page.getByTestId('relations-classes')).toHaveText('Equivalence classes: {1, 2}, {3, 4}');
  await expect(page.getByTestId('relations-antisymmetric')).toHaveText('Antisymmetric: no. (1, 2) and (2, 1) are both in the relation.');
  await expect(page.getByTestId('relations-reflexive')).toHaveText('Reflexive: yes. Every element is related to itself.');
  await both(page, '/lab/relations equivalence', findings);

  await page.getByTestId('relations-example-1').click();
  await expect(page.getByTestId('relations-answer')).toHaveText('A partial order (reflexive, antisymmetric and transitive).');
  await expect(page.getByTestId('relations-symmetric')).toHaveText('Symmetric: no. (1, 2) is in the relation but (2, 1) is not.');
  await expect(page.getByTestId('relations-classes')).toHaveCount(0);

  await page.getByTestId('relations-example-2').click();
  await expect(page.getByTestId('relations-answer')).toHaveText('Neither an equivalence relation nor a partial order: it is not reflexive, symmetric or transitive.');
  await expect(page.getByTestId('relations-transitive')).toHaveText('Transitive: no. (1, 2) and (2, 3) are in the relation but (1, 3) is not.');
  await expect(page.getByTestId('relations-closure')).toHaveText([
    'Reflexive closure: add (1, 1), (2, 2), (3, 3), (4, 4) (7 pairs in all)',
    'Symmetric closure: add (2, 1), (3, 2), (4, 3) (6 pairs in all)',
    'Transitive closure: add (1, 3), (1, 4), (2, 4) (6 pairs in all)',
  ]);
  await both(page, '/lab/relations closures', findings);

  await page.getByTestId('relations-example-3').click();
  await expect(page.getByTestId('relations-answer')).toHaveText('A strict partial order (irreflexive, antisymmetric and transitive).');
  await expect(page.getByTestId('relations-closure').nth(2)).toHaveText('Transitive closure: nothing to add, R already has this property');

  // Mistakes keep the last result.
  await page.getByTestId('relations-pairs').fill('(1,5)');
  await expect(page.getByTestId('relations-error')).toContainText('5 is in a pair but not in the set.');
  await expect(page.getByTestId('relations-answer')).toHaveText('A strict partial order (irreflexive, antisymmetric and transitive).');
  await page.getByTestId('relations-pairs').fill('(1,1), (2,2), (3,3)');
  await expect(page.getByTestId('relations-answer')).toContainText('equality relation');
  await page.getByTestId('relations-set').fill('a b');
  await expect(page.getByTestId('relations-error')).toContainText('1 is in a pair but not in the set.');
  await page.getByTestId('relations-pairs').fill('(a,b), (b,a)');
  await expect(page.getByTestId('relations-symmetric')).toHaveText('Symmetric: yes. Every pair has its reverse.');
  await expect(page.getByTestId('relations-transitive')).toHaveText('Transitive: no. (a, b) and (b, a) are in the relation but (a, a) is not.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=closure&seed=7');
  const set = practiceSet(7, 5, ['closure']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Transitive closure');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
