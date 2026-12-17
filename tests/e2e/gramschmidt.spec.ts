import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Gram–Schmidt lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Gram–Schmidt lab: plane and space vectors, a dependent vector, QR, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('orthonormal');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 343');
  await page.getByTestId('lab-gram–schmidt').click();
  await expect(page).toHaveURL(/\/lab\/gramschmidt$/);

  await expect(page.getByTestId('gs-answer')).toHaveText('The 2 vectors are independent, so they give 2 orthonormal vectors: e1 = (0.9487, 0.3162), e2 = (−0.3162, 0.9487).');
  await expect(page.getByTestId('lab-note')).toHaveText('1. v1 = (3, 1) starts the basis: u1 = v1, ‖u1‖ = 3.162, so e1 = u1 ÷ ‖u1‖ = (0.9487, 0.3162).');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('2. u2 = v2 − 0.8 u1 = (−0.4, 1.2) (v2·u1 ÷ u1·u1 = 0.8); ‖u2‖ = 1.265, so e2 = (−0.3162, 0.9487).');
  await expect(page.getByTestId('gs-r')).toContainText('3.162');
  await expect(page.getByTestId('gs-r')).toContainText('2.53');
  await both(page, '/lab/gramschmidt plane', findings);

  await page.getByTestId('gs-example-1').click();
  await expect(page.getByTestId('gs-answer')).toHaveText(
    'The 3 vectors are independent, so they give 3 orthonormal vectors: e1 = (0.7071, 0.7071, 0), e2 = (0.4082, −0.4082, 0.8165), e3 = (−0.5774, 0.5774, 0.5774).',
  );
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText(
    '3. u3 = v3 − 0.5 u1 − 0.3333 u2 = (−0.6667, 0.6667, 0.6667) (v3·u1 ÷ u1·u1 = 0.5, v3·u2 ÷ u2·u2 = 0.3333); ‖u3‖ = 1.155, so e3 = (−0.5774, 0.5774, 0.5774).',
  );

  await page.getByTestId('gs-example-2').click();
  await expect(page.getByTestId('gs-answer')).toHaveText(
    'Only 2 of the 3 vectors are independent (v2 adds no new direction), so the orthonormal basis has 2 vectors: e1 = (0.4472, 0.8944, 0), e2 = (−0.3651, 0.1826, 0.9129).',
  );
  await expect(page.getByTestId('gs-table')).toContainText('dropped');
  await expect(page.getByTestId('gs-noqr')).toBeVisible();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText(
    '2. u2 = v2 − 2 u1 = (0, 0, 0) (v2·u1 ÷ u1·u1 = 2): the zero vector, so v2 is a combination of the earlier vectors, adds no new direction and is dropped.',
  );
  await both(page, '/lab/gramschmidt dependent', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('gs-vectors').fill('1 2; 1 2 3');
  await expect(page.getByTestId('gs-error')).toContainText('Every vector needs the same number of components: v1 has 2, v2 has 3.');
  await expect(page.getByTestId('gs-answer')).toContainText('Only 2 of the 3 vectors are independent');
  await page.getByTestId('gs-vectors').fill('0 0; 3 4');
  await expect(page.getByTestId('gs-error')).toHaveCount(0);
  await expect(page.getByTestId('gs-answer')).toHaveText('Only 1 of the 2 vectors is independent (v1 adds no new direction), so the orthonormal basis has 1 vector: e1 = (0.6, 0.8).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=gram&seed=7');
  const set = practiceSet(7, 5, ['gram']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Gram–Schmidt orthogonalisation');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
