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

test('Epicyclic gear lab: reducer, reverse, overdrive, two inputs, assembly, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('epicyclic');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 566');
  await page.getByTestId('lab-epicyclic').click();
  await expect(page).toHaveURL(/\/lab\/epicyclic$/);

  await expect(page.getByTestId('epi-answer')).toHaveText('With the ring held, the arm turns at 300 rpm, the same way as the sun: a reduction of 3.333 to 1.');
  await expect(page.getByTestId('epi-line').nth(1)).toHaveText('Each planet turns at −750 rpm seen from outside, and −1050 rpm on its own pin.');
  await expect(page.getByTestId('epi-line').nth(2)).toHaveText('Torques applied from outside: sun 10, ring 23.33, arm −33.33 N·m; they add up to 0.');
  await expect(page.getByTestId('epi-table')).toContainText('−1050');
  await both(page, '/lab/epicyclic reducer', findings);

  await page.getByTestId('epi-example-2').click();
  await expect(page.getByTestId('epi-answer')).toHaveText('With the sun held, the ring turns at 1000 rpm, the same way as the arm: a speed-up of 1 to 1.429.');
  await page.getByTestId('epi-example-3').click();
  await expect(page.getByTestId('epi-answer')).toHaveText('The sun turns at 3300 rpm.');
  await expect(page.getByTestId('epi-line').nth(3)).toHaveText('Power in (+) and out (−): sun −13820 W, ring −16340 W, arm 30160 W. Without friction these add up to 0.');
  await both(page, '/lab/epicyclic two inputs', findings);
  await page.getByTestId('epi-planets').fill('5');
  await expect(page.getByTestId('epi-line').nth(4)).toHaveText('5 equally spaced planets cannot be fitted: (30 + 78)/5 is not a whole number.');

  // Mistakes keep the last answer.
  await page.getByTestId('epi-ring').fill('79');
  await expect(page.getByTestId('epi-error')).toHaveText('Ring teeth minus sun teeth must be even, because the planet has half of that difference. Showing the last answer that worked.');
  await expect(page.getByTestId('epi-answer')).toHaveText('The sun turns at 3300 rpm.');
  await page.getByTestId('epi-ring').fill('70');
  await page.getByTestId('epi-find-arm').click();
  await page.getByTestId('epi-speed-sun').fill('700');
  await page.getByTestId('epi-speed-ring').fill('-300');
  await expect(page.getByTestId('epi-error')).toHaveCount(0);
  await expect(page.getByTestId('epi-answer')).toHaveText('The arm stands still with these two speeds.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=epicyclic&seed=7');
  const set = practiceSet(7, 5, ['epicyclic']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Epicyclic gear speeds');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
