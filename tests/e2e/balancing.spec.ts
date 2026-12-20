import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The balancing lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Balancing lab: one plane, two planes, polygons, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('couple polygon');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 447');
  await page.getByTestId('lab-balancing').click();
  await expect(page).toHaveURL(/\/lab\/balancing$/);

  await expect(page.getByTestId('bl-answer')).toHaveText('Balancing mass: 116.1 kg at 200 mm and 201.3° (m·r = 23220 kg·mm).');
  await expect(page.getByTestId('bl-line-0')).toHaveText('Σ m·r: horizontal 21630, vertical 8439 kg·mm, so |Σ m·r| = 23220 kg·mm at 21.31°.');
  await expect(page.getByTestId('bl-line-2')).toHaveText('At 300 rpm, ω = 31.42 rad/s: unbalanced force 22920 N before balancing.');
  await both(page, '/lab/balancing one plane', findings);

  await page.getByTestId('bl-example-1').click();
  await expect(page.getByTestId('bl-answer')).toHaveText('Plane A: 7.395 kg at 100 mm and 205.6°. Plane B: 7.216 kg at 100 mm and 242.5°.');
  await expect(page.getByTestId('bl-line-2')).toHaveText('Plane B is 600 mm from A, so m_B·r_B = 433000 / 600 = 721.6 kg·mm at 242.5°: m_B = 7.216 kg at 100 mm.');
  await expect(page.getByTestId('bl-line-4')).toHaveText('At 600 rpm, ω = 62.83 rad/s: unbalanced force 5473 N and couple about A 1709 N·m before balancing.');
  await both(page, '/lab/balancing two planes', findings);

  await page.getByTestId('bl-example-3').click();
  await expect(page.getByTestId('bl-answer')).toHaveText('Already balanced: no balancing mass is needed.');

  // Mistakes keep the last answer.
  await page.getByTestId('bl-masses').fill('10 100');
  await expect(page.getByTestId('bl-error')).toContainText('Mass 1: write 3 numbers, m r θ, such as 12 100 30.');
  await expect(page.getByTestId('bl-answer')).toHaveText('Already balanced: no balancing mass is needed.');
  await page.getByTestId('bl-masses').fill('10 100 0');
  await page.getByTestId('bl-radii').fill('50');
  await expect(page.getByTestId('bl-error')).toHaveCount(0);
  await expect(page.getByTestId('bl-answer')).toHaveText('Balancing mass: 20 kg at 50 mm and 180° (m·r = 1000 kg·mm).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=balancing&seed=7');
  const set = practiceSet(7, 5, ['balancing']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Balancing rotating masses');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
