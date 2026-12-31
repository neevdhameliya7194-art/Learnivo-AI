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

test('Flitched beam lab: safe moment, shorter plates, middle plate, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('modular ratio timber');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 813');
  await page.getByTestId('lab-flitched').click();
  await expect(page).toHaveURL(/\/lab\/flitch$/);

  await expect(page.getByTestId('flb-answer')).toHaveText('The beam safely carries a moment of 61.88 kN·m, and the timber alone 18 kN·m. The steel reaches its limit first.');
  await expect(page.getByTestId('flb-equal')).toHaveText('Together, as timber: 337.5 × 10⁶ + 20 × 45 × 10⁶ = 1238 × 10⁶ mm⁴.');
  await expect(page.getByTestId('flb-share')).toHaveText('The steel carries 72.73% of the moment.');
  await both(page, '/lab/flitch side plates', findings);
  await page.getByTestId('flb-example-1').click();
  await expect(page.getByTestId('flb-answer')).toHaveText('The beam safely carries a moment of 32.22 kN·m, and the timber alone 18 kN·m. The timber reaches its limit first.');
  await page.getByTestId('flb-example-2').click();
  await expect(page.getByTestId('flb-answer')).toHaveText('The beam safely carries a moment of 14.75 kN·m, and the timber alone 4.667 kN·m. The timber reaches its limit first.');
  // Mistakes keep the last answer.
  await page.getByTestId('flb-h').fill('250');
  await expect(page.getByTestId('flb-error')).toHaveText('The plate depth is from 10 mm to the timber depth, 200 mm. Showing the last answer that worked.');
  await expect(page.getByTestId('flb-answer')).toContainText('14.75');
  await page.getByTestId('flb-h').fill('150');
  await expect(page.getByTestId('flb-error')).toHaveCount(0);
  await both(page, '/lab/flitch middle plate', findings);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=flitch&seed=7');
  const set = practiceSet(7, 5, ['flitch']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Flitched beams');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
