import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Prüfer code lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Prüfer code lab: encode, decode, degrees, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('prüfer');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 367');
  await page.getByTestId('lab-prüfer').click();
  await expect(page).toHaveURL(/\/lab\/prufer$/);

  await expect(page.getByTestId('pf-answer')).toHaveText('The Prüfer code of this tree on 6 vertices is (4, 4, 4, 5). It is one of 6^4 = 1296 labelled trees on 6 vertices.');
  await expect(page.getByTestId('lab-note')).toHaveText('1. The smallest leaf is 1. Write down its neighbour 4 and remove 1. Code so far: (4).');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('4. The smallest leaf is 4. Write down its neighbour 5 and remove 4. Code so far: (4, 4, 4, 5). Two vertices are left, 5 and 6, so stop.');
  await expect(page.getByTestId('pf-code')).toHaveText('Code so far: (4, 4, 4, 5)');
  await expect(page.getByTestId('pf-degrees')).toContainText('4');
  await both(page, '/lab/prufer encode', findings);

  await page.getByTestId('pf-example-1').click();
  await expect(page.getByTestId('pf-answer')).toHaveText('The sequence (3, 3, 4) gives the tree on 5 vertices with edges 1–3, 2–3, 3–4, 4–5.');
  await expect(page.getByTestId('lab-note')).toHaveText('1. Entry 1 is 3. The smallest vertex of degree 1 is 1, so join 1–3; 1 is used up and 3 now has degree 2.');
  await expect(page.getByTestId('pf-table')).toContainText('4–5');
  await both(page, '/lab/prufer decode', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('pf-input').fill('6 1');
  await expect(page.getByTestId('pf-error')).toContainText('Every number must be from 1 to 4');
  await expect(page.getByTestId('pf-answer')).toContainText('The sequence (3, 3, 4)');
  await page.getByTestId('pf-input').fill('1 1 1 1');
  await expect(page.getByTestId('pf-error')).toHaveCount(0);
  await expect(page.getByTestId('pf-answer')).toHaveText('The sequence (1, 1, 1, 1) gives the tree on 6 vertices with edges 1–2, 1–3, 1–4, 1–5, 1–6.');
  await page.getByTestId('pf-mode-encode').click();
  await page.getByTestId('pf-input').fill('1-2, 2-3, 1-3, 4-5');
  await expect(page.getByTestId('pf-error')).toContainText('Those edges contain a cycle, so they do not form a tree.');
  await expect(page.getByTestId('pf-answer')).toContainText('(4, 4, 4, 5)');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=prufer&seed=7');
  const set = practiceSet(7, 5, ['prufer']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Prüfer codes of labelled trees');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
