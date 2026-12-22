import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The divergence and curl lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Divergence and curl lab: partial derivatives, source or sink, spin, Green’s theorem, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('divergence');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 518');
  await page.getByTestId('lab-divergence').click();
  await expect(page).toHaveURL(/\/lab\/vecfield$/);

  await expect(page.getByTestId('vf-answer')).toHaveText('At (1, 2): F = (2, 4), div F = 8, curl F = 3 k. The point is a source and the field turns anticlockwise there.');
  await expect(page.getByTestId('vf-steps')).toContainText('Partial derivatives: ∂P/∂x = 2x·y, ∂P/∂y = x^2, ∂Q/∂x = y^2, ∂Q/∂y = x·2y.');
  await expect(page.getByTestId('vf-steps')).toContainText('circulation ÷ area = 3 ≈ curl, outward flux ÷ area = 8 ≈ div.');
  await expect(page.getByTestId('vf-green')).toHaveText('div F = 2x·y + x·2y and curl F = (y^2 − x^2) k. Around the point: circulation ÷ area 3, outward flux ÷ area 8.');
  await both(page, '/lab/vecfield x²y', findings);

  await page.getByTestId('vf-example-2').click();
  await expect(page.getByTestId('vf-answer')).toHaveText('At (1, 1): F = (2, 1), div F = 2, curl F = 0 k. The point is a source and the field does not rotate there.');
  await expect(page.getByTestId('vf-steps')).toContainText('curl F = (∂Q/∂x − ∂P/∂y) k = 2x − 2x = 0; at (1, 1) it is 0: no rotation.');
  await expect(page.getByTestId('vf-steps')).toContainText('The curl is 0 at every grid point of the plotted square, so here the field behaves like a gradient (conservative)');
  await page.getByTestId('vf-example-3').click();
  await expect(page.getByTestId('vf-answer')).toHaveText('At (0, 0): F = (0, 0), div F = −2, curl F = −2 k. The point is a sink and the field turns clockwise there.');
  await both(page, '/lab/vecfield spiral sink', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('vf-example-0').click();
  await expect(page.getByTestId('vf-answer')).toHaveText('At (1, 0): F = (0, 1), div F = 0, curl F = 2 k. The point is neither a source nor a sink and the field turns anticlockwise there.');
  await page.getByTestId('vf-q').fill('z');
  await expect(page.getByTestId('vf-error')).toContainText('In Q(x, y): "z" is not known.');
  await expect(page.getByTestId('vf-error')).toContainText('Showing the last answer that worked.');
  await expect(page.getByTestId('vf-answer')).toContainText('curl F = 2 k');
  await page.getByTestId('vf-q').fill('x');
  await page.getByTestId('vf-x').fill('2');
  await page.getByTestId('vf-y').fill('2');
  await expect(page.getByTestId('vf-error')).toHaveCount(0);
  await expect(page.getByTestId('vf-answer')).toHaveText('At (2, 2): F = (−2, 2), div F = 0, curl F = 2 k. The point is neither a source nor a sink and the field turns anticlockwise there.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=vecfield&seed=7');
  const set = practiceSet(7, 5, ['vecfield']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Divergence and curl');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
