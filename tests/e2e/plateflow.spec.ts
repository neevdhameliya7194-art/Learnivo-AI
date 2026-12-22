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

test('Plate flow lab: moving plate, pressure, back flow, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('couette');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 544');
  await page.getByTestId('lab-flow').click();
  await expect(page).toHaveURL(/\/lab\/plateflow$/);

  await expect(page.getByTestId('pf-answer')).toHaveText('Each metre of width carries 1 litres a second at a mean speed of 0.5 m/s.');
  await both(page, '/lab/plateflow moving plate', findings);
  await page.getByTestId('pf-example-1').click();
  await expect(page.getByTestId('pf-line').nth(2)).toHaveText('du/dy = 0 at y = h/2 + μU/((−dp/dx)·h) = 1 mm, where the speed is 0.03 m/s.');
  await both(page, '/lab/plateflow pressure', findings);
  await page.getByTestId('pf-example-3').click();
  await expect(page.getByTestId('pf-answer')).toHaveText('Each metre of width carries 0 litres a second at a mean speed of 0 m/s, with back flow near the fixed plate.');
  await expect(page.getByTestId('pf-line').nth(4)).toHaveText('Pressure rises faster than 2μU/h² = 50000 Pa/m, so the fluid below y = 1.333 mm runs backwards.');
  await both(page, '/lab/plateflow back flow', findings);
  await page.getByTestId('pf-example-4').click();
  await expect(page.getByTestId('pf-answer')).toHaveText('Each metre of width carries 5 litres a second at a mean speed of 0.5 m/s. Too fast for laminar flow: do not trust these numbers.');

  // Mistakes keep the last answer.
  await page.getByTestId('pf-U').fill('0');
  await expect(page.getByTestId('pf-error')).toHaveText('Nothing moves the fluid. Give the plate a speed or the fluid a pressure drop. Showing the last answer that worked.');
  await expect(page.getByTestId('pf-answer')).toContainText('Each metre of width carries 5 litres');
  await page.getByTestId('pf-U').fill('0.1');
  await expect(page.getByTestId('pf-error')).toHaveCount(0);
  await expect(page.getByTestId('pf-answer')).toHaveText('Each metre of width carries 0.5 litres a second at a mean speed of 0.05 m/s.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=plateflow&seed=7');
  const set = practiceSet(7, 5, ['plateflow']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Flow between parallel plates');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
