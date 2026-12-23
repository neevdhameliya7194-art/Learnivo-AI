import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// This lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Hanging cable lab: parabola, uneven supports, catenary, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('catenary');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 583');
  await page.getByTestId('lab-hanging').click();
  await expect(page).toHaveURL(/\/lab\/cable$/);

  await expect(page.getByTestId('ca-answer')).toHaveText('The cable pulls hardest at both supports, with 1346 kN. The horizontal part is 1250 kN everywhere.');
  await expect(page.getByTestId('ca-line').nth(1)).toHaveText('Horizontal pull: H = wL²/8d = 10 × 100² ÷ (8 × 10) = 1250 kN.');
  await both(page, '/lab/cable bridge', findings);
  await page.getByTestId('ca-example-1').click();
  await expect(page.getByTestId('ca-answer')).toHaveText('The cable pulls hardest at the right support, with 4176 kN. The horizontal part is 4000 kN everywhere.');
  await expect(page.getByTestId('ca-line').nth(0)).toHaveText('Lowest point: a : b = √4 : √9, so it is 40 m from the left support and 60 m from the right one.');
  await page.getByTestId('ca-example-2').click();
  await expect(page.getByTestId('ca-line').nth(3)).toHaveText('Tension: T = H + w × dip = 21.23 kN on the left and 21.23 kN on the right. The vertical forces are 2.254 kN and 2.254 kN.');
  await page.getByTestId('ca-example-3').click();
  await expect(page.getByTestId('ca-answer')).toHaveText('The cable pulls hardest at the right support, with 1.049 kN. The horizontal part is 0.2492 kN everywhere.');
  await both(page, '/lab/cable chain', findings);
  await page.getByTestId('ca-example-0').click();
  await page.getByTestId('ca-kind-catenary').click();
  await expect(page.getByTestId('ca-answer')).toHaveText('The cable pulls hardest at both supports, with 1366 kN. The horizontal part is 1266 kN everywhere.');

  // Mistakes keep the last answer.
  await page.getByTestId('ca-dipA').fill('0');
  await page.getByTestId('ca-dipB').fill('0');
  await expect(page.getByTestId('ca-error')).toHaveText('A loaded cable cannot be straight and level. Give at least one dip above 0. Showing the last answer that worked.');
  await page.getByTestId('ca-dipA').fill('10');
  await page.getByTestId('ca-dipB').fill('10');
  await page.getByTestId('ca-kind-parabola').click();
  await expect(page.getByTestId('ca-error')).toHaveCount(0);
  await expect(page.getByTestId('ca-answer')).toHaveText('The cable pulls hardest at both supports, with 1346 kN. The horizontal part is 1250 kN everywhere.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=cable&seed=7');
  const set = practiceSet(7, 5, ['cable']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Hanging cable');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
