import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The thick cylinder lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test("Thick cylinder lab: Lamé stresses, design radius, mistakes and practice", async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('lamé');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 560');
  await page.getByTestId('lab-thick').click();
  await expect(page).toHaveURL(/\/lab\/thickcyl$/);

  await expect(page.getByTestId('tk-answer')).toHaveText('Hoop stress 20.8 MPa at the bore and 12.8 MPa outside; the thin-cylinder formula gives 16 MPa.');
  await expect(page.getByTestId('tk-constants')).toHaveText('A = 6.4 MPa, B = 576000 N; longitudinal stress (closed ends) 6.4 MPa; largest shear 14.4 MPa at the bore.');
  await expect(page.getByTestId('tk-step').last()).toHaveText('The thin-cylinder formula (pi − po)·ri/t = 8 × 200/100 = 16 MPa underestimates the bore hoop stress by 4.8 MPa.');
  await expect(page.getByTestId('tk-safe')).toHaveCount(0);
  await expect(page.getByTestId('tk-table')).toContainText('20.8');
  await both(page, '/lab/thickcyl pipe', findings);

  await page.getByTestId('tk-example-1').click();
  await expect(page.getByTestId('tk-answer')).toHaveText('Hoop stress 78 MPa at the bore and 48 MPa outside; the thin-cylinder formula gives 60 MPa.');
  await expect(page.getByTestId('tk-safe')).toHaveText('Safe: bore hoop stress 78 MPa against 80 MPa allowed. Least outer radius 148.3 mm.');

  await page.getByTestId('tk-example-2').click();
  await expect(page.getByTestId('tk-answer')).toHaveText('Hoop stress −72 MPa at the bore and −52 MPa outside; the thin-cylinder formula gives −40 MPa.');
  await page.getByTestId('tk-allowable').fill('50');
  await expect(page.getByTestId('tk-safe')).toHaveText('Not safe: bore hoop stress 72 MPa against 50 MPa allowed.');
  await both(page, '/lab/thickcyl external', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('tk-ro').fill('40');
  await expect(page.getByTestId('tk-error')).toContainText('The outer radius must be bigger than the inner radius.');
  await expect(page.getByTestId('tk-answer')).toContainText('Hoop stress −72 MPa at the bore');
  await page.getByTestId('tk-ro').fill('75');
  await expect(page.getByTestId('tk-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=thickcyl&seed=7');
  const set = practiceSet(7, 5, ['thickcyl']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Thick cylinders (Lamé)');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
