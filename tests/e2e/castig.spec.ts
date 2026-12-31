import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Castigliano lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test("Castigliano lab: real and dummy loads, strain energy, mistakes and practice", async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('castigliano');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 768');
  await page.getByTestId('lab-castigliano’s').click();
  await expect(page).toHaveURL(/\/lab\/castig$/);

  await expect(page.getByTestId('cg-answer')).toHaveText('δ at x = 3 m is 9 mm down (EI = 10000 kN·m²; a real load acts there, so δ = ∂U/∂P). Strain energy U = 45 J.');
  await expect(page.getByTestId('cg-table')).toContainText('10 kN, 30 kN·m');
  await both(page, '/lab/castig cantilever', findings);

  await page.getByTestId('cg-example-1').click();
  await expect(page.getByTestId('cg-answer')).toHaveText('δ at x = 4 m is 14.84 mm down (EI = 8000 kN·m²; a dummy load Q is put there and set to zero after differentiating). Strain energy U = 46.87 J.');
  await page.getByTestId('cg-example-2').click();
  await expect(page.getByTestId('cg-answer')).toHaveText('δ at x = 4 m is 36.6 mm down (EI = 12000 kN·m²; a dummy load Q is put there and set to zero after differentiating). Strain energy U = 770.3 J.');
  await expect(page.getByTestId('cg-table')).toContainText('26.25 kN, 23.75 kN');
  await expect(page.getByTestId('cg-table')).toContainText('71.25 kN·m at x = 5 m');
  await both(page, '/lab/castig simply supported', findings);
  await page.getByTestId('cg-example-3').click();
  await expect(page.getByTestId('cg-answer')).toHaveText('δ at x = 3 m is 5.273 mm down (EI = 16000 kN·m²; a dummy load Q is put there and set to zero after differentiating). Strain energy U = 50.62 J.');

  // Mistakes keep the last answer.
  await page.getByTestId('cg-x').fill('6');
  await expect(page.getByTestId('cg-error')).toHaveText('The point must lie between the supports: more than 0 and less than 6 m. Showing the last answer that worked.');
  await expect(page.getByTestId('cg-answer')).toContainText('5.273 mm');
  await page.getByTestId('cg-beam-cantilever').click();
  await expect(page.getByTestId('cg-error')).toHaveCount(0);
  await expect(page.getByTestId('cg-answer')).toHaveText('δ at x = 6 m is 50.62 mm down (EI = 16000 kN·m²; a dummy load Q is put there and set to zero after differentiating). Strain energy U = 303.7 J.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=castig&seed=7');
  const set = practiceSet(7, 5, ['castig']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText("Castigliano's theorem");
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
