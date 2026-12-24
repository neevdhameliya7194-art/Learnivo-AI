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

test('Cavitation lab: NPSH, hot water, highest place, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('suction lift');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 692');
  await page.getByTestId('lab-cavitation').click();
  await expect(page).toHaveURL(/\/lab\/npsh$/);

  await expect(page.getByTestId('np-answer')).toHaveText('No cavitation: 6.873 m of NPSH is available and the pump needs 3.5 m. It may sit at most 6.373 m above the water.');
  await expect(page.getByTestId('np-working')).toContainText('NPSH available = 10.34 − 0.2389 − 3 − 0.2329 = 6.873 m');
  await both(page, '/lab/npsh cold water', findings);

  await page.getByTestId('np-example-1').click();
  await expect(page.getByTestId('np-answer')).toHaveText('Cavitation: 2.419 m of NPSH is available, but the pump needs 3.5 m. It must sit at most 1.919 m above the water.');
  await page.getByTestId('np-example-4').click();
  await expect(page.getByTestId('np-answer')).toHaveText('No cavitation: 5.737 m of NPSH is available and the pump needs 3.5 m. It must sit at least 3.763 m below the water level.');
  await both(page, '/lab/npsh boiler feed', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('np-temp').fill('120');
  await expect(page.getByTestId('np-error')).toHaveText('The water temperature must be 0 to 100 °C. Showing the last answer that worked.');
  await expect(page.getByTestId('np-answer')).toContainText('5.737 m');
  await page.getByTestId('np-temp').fill('20');
  await expect(page.getByTestId('np-error')).toHaveCount(0);
  await expect(page.getByTestId('np-answer')).toContainText('It may sit at most');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=npsh&seed=7');
  const set = practiceSet(7, 5, ['npsh']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('NPSH and cavitation');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
