import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The impact loading lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Impact loading lab: gradual, sudden and impact stress, energy, yielding, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('resilience');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 579');
  await page.getByTestId('lab-strain').click();
  await expect(page).toHaveURL(/\/lab\/impactload$/);

  await expect(page.getByTestId('il-answer')).toHaveText('Gradually applied: σ = W/A = 0.6667 MPa. Dropped from 20 mm: σ = (W/A)(1 + √(1 + 2AEh/(WL))) = 60.3 MPa, 90.45 times the gradual stress (sudden load: 1.333 MPa); extension δ = σL/E = 0.4522 mm and strain energy U = σ²AL/(2E) = 2.045 J = W(h + δ). Within the yield stress 250 MPa (factor of safety 4.146). The highest drop before yielding is 349.7 mm.');
  await expect(page.getByTestId('il-working')).toContainText('35.16');
  await expect(page.getByTestId('il-approx')).toHaveText('The estimate √(2EWh/(AL)) ignores δ next to h: here it gives 59.63 MPa, 1.112% below the exact 60.3 MPa.');
  await both(page, '/lab/impactload textbook', findings);

  await page.getByTestId('il-example-1').click();
  await expect(page.getByTestId('il-answer')).toHaveText('Gradually applied: σ = W/A = 50 MPa. Applied suddenly (h = 0): σ = 2W/A = 100 MPa, twice the gradual stress; extension δ = σL/E = 1 mm and strain energy U = σ²AL/(2E) = 20 J = W(h + δ). Within the yield stress 250 MPa (factor of safety 2.5). The highest drop before yielding is 3.75 mm.');
  await expect(page.getByTestId('il-approx')).toHaveText('With h = 0 the estimate √(2EWh/(AL)) gives 0, which is why it must not be used for a sudden load.');
  await page.getByTestId('il-example-2').click();
  await expect(page.getByTestId('il-answer')).toContainText('= 1051 MPa, 21.02 times the gradual stress (sudden load: 100 MPa)');
  await expect(page.getByTestId('il-answer')).toContainText('Above the yield stress 250 MPa, so the bar would yield and these elastic formulas no longer hold. The highest drop before yielding is 1.875 mm.');
  await both(page, '/lab/impactload yields', findings);
  await page.getByTestId('il-example-3').click();
  await expect(page.getByTestId('il-answer')).toContainText('= 112.2 MPa, 67.34 times the gradual stress');
  await expect(page.getByTestId('il-working')).toContainText('0.1818');

  // A load that yields the bar even when applied suddenly.
  await page.getByTestId('il-w').fill('20000');
  await page.getByTestId('il-h').fill('0');
  await page.getByTestId('il-a').fill('100');
  await page.getByTestId('il-l').fill('1000');
  await page.getByTestId('il-e').fill('200');
  await page.getByTestId('il-sy').fill('250');
  await expect(page.getByTestId('il-answer')).toContainText('Even applied suddenly this load yields the bar: no drop height is safe.');

  // Mistakes keep the last answer.
  await page.getByTestId('il-example-0').click();
  await page.getByTestId('il-h').fill('-5');
  await expect(page.getByTestId('il-error')).toHaveText('The drop height h is a number of millimetres from 0 (a sudden load) to 100000. Showing the last answer that worked.');
  await expect(page.getByTestId('il-answer')).toContainText('= 60.3 MPa');
  await page.getByTestId('il-h').fill('40');
  await expect(page.getByTestId('il-error')).toHaveCount(0);
  await expect(page.getByTestId('il-answer')).toContainText('Dropped from 40 mm: σ = (W/A)(1 + √(1 + 2AEh/(WL))) = 85 MPa, 127.5 times the gradual stress');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=impactload&seed=7');
  const set = practiceSet(7, 5, ['impactload']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Strain energy and impact loading');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
