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

test('Fatigue lab: safety lines, notch, finite life, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('soderberg');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 705');
  await page.getByTestId('lab-fatigue').click();
  await expect(page).toHaveURL(/\/lab\/fatigue$/);

  await expect(page.getByTestId('ft-answer')).toHaveText('Alternating stress 80 MPa, mean stress 120 MPa. The part should last for ever by Goodman, with a safety factor of 1.875.');
  await expect(page.getByTestId('ft-working')).toContainText('Goodman: 1/n = 80/240 + 120/600 = 0.5333, n = 1.875');
  await expect(page.getByTestId('ft-table')).toContainText('2.342');
  await both(page, '/lab/fatigue steel rod', findings);

  // A notch turns the same load into a finite life.
  await page.getByTestId('ft-example-1').click();
  await expect(page.getByTestId('ft-answer')).toHaveText('Alternating stress 80 MPa, mean stress 120 MPa. Goodman gives 0.9375, less than 1: the part breaks after about 510000 cycles.');
  await expect(page.getByTestId('ft-table')).toContainText('not safe');
  await page.getByTestId('ft-example-3').click();
  await expect(page.getByTestId('ft-working')).toContainText('−80 MPa, counted as 0 for fatigue');
  await page.getByTestId('ft-example-4').click();
  await expect(page.getByTestId('ft-table')).toContainText('0.9449');
  await both(page, '/lab/fatigue high mean', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ft-min').fill('500');
  await expect(page.getByTestId('ft-error')).toHaveText('The smallest stress must not be above the largest stress. Showing the last answer that worked.');
  await expect(page.getByTestId('ft-answer')).toContainText('mean stress 340 MPa');
  await page.getByTestId('ft-min').fill('−390');
  await expect(page.getByTestId('ft-error')).toHaveCount(0);
  await expect(page.getByTestId('ft-answer')).toContainText('mean stress 0 MPa');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=fatigue&seed=7');
  const set = practiceSet(7, 5, ['fatigue']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Fatigue safety factor');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
