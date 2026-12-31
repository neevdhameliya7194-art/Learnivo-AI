import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Curved beam lab: neutral axis, stresses, three sections, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('winkler');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 813');
  await page.getByTestId('lab-curved').click();
  await expect(page).toHaveURL(/\/lab\/curvedbeam$/);

  await expect(page.getByTestId('cb-answer')).toHaveText('The inside of the bend carries 126.8 MPa and the outside −42.25 MPa. A straight-beam formula would give 87.5 MPa inside, so the real stress is 44.87% higher.');
  await expect(page.getByTestId('cb-axis')).toHaveText('2. Neutral axis rn = h ÷ ln(ro ÷ ri) = 80 ÷ ln(120 ÷ 40) = 72.82 mm, so e = R − rn = 7.181 mm.');
  await both(page, '/lab/curvedbeam rectangle', findings);
  await page.getByTestId('cb-example-1').click();
  await expect(page.getByTestId('cb-answer')).toContainText('carries 121.9 MPa and the outside −60.97 MPa');
  await expect(page.getByTestId('cb-axis')).toContainText('= 80.61 mm');
  await both(page, '/lab/curvedbeam trapezium', findings);
  await page.getByTestId('cb-example-2').click();
  await expect(page.getByTestId('cb-answer')).toContainText('carries 121.8 MPa and the outside −52.19 MPa');
  await expect(page.getByTestId('cb-bi')).toHaveCount(0);
  await both(page, '/lab/curvedbeam round', findings);
  // Mistakes keep the last answer.
  await page.getByTestId('cb-ri').fill('0');
  await expect(page.getByTestId('cb-error')).toHaveText('The inner radius is a number from 5 to 2000 mm. Showing the last answer that worked.');
  await expect(page.getByTestId('cb-answer')).toContainText('121.8 MPa');
  await page.getByTestId('cb-example-3').click();
  await expect(page.getByTestId('cb-error')).toHaveCount(0);
  await expect(page.getByTestId('cb-answer')).toContainText('so the real stress is 6.235% higher.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=curvedbeam&seed=7');
  const set = practiceSet(7, 5, ['curvedbeam']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Curved beams and crane hooks');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
