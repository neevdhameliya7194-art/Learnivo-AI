import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The static hazard lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Static hazard lab: uncovered cells, consensus fixes, the timing glitch, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('glitch');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 422');
  await page.getByTestId('lab-static').click();
  await expect(page).toHaveURL(/\/lab\/sthazard$/);

  await expect(page.getByTestId('sh-answer')).toHaveText("1 static-1 hazard; add AC: F = AB' + BC + AC.");
  await expect(page.getByTestId('sh-line').nth(2)).toHaveText("Hazard 1: B changes with A = 1, C = 1 (ABC = 111 ↔ 101): BC covers one cell and AB' the other");
  await expect(page.getByTestId('sh-line').nth(4)).toHaveText('Simulated with 1 unit per gate: when B falls at t = 2, the output drops to 0 at t = 4 before returning to 1; with the consensus term it stays 1');
  await both(page, '/lab/sthazard three variables', findings);

  await page.getByTestId('sh-example-2').click();
  await expect(page.getByTestId('sh-answer')).toHaveText("3 static-1 hazards; add BC + ABD: F = A'B + AC + BC'D + BC + ABD.");
  await both(page, '/lab/sthazard four variables', findings);
  await page.getByTestId('sh-example-3').click();
  await expect(page.getByTestId('sh-answer')).toHaveText('No static-1 hazard in F = AB + BC + AC.');

  // Mistakes keep the last answer.
  await page.getByTestId('sh-sop').fill("AA'B + C");
  await expect(page.getByTestId('sh-error')).toContainText(`"AA'B" has both A and A', so it is always 0. Remove it. Showing the last answer that worked.`);
  await expect(page.getByTestId('sh-answer')).toHaveText('No static-1 hazard in F = AB + BC + AC.');
  await page.getByTestId('sh-sop').fill("AB + A'C");
  await expect(page.getByTestId('sh-error')).toHaveCount(0);
  await expect(page.getByTestId('sh-answer')).toHaveText("1 static-1 hazard; add BC: F = AB + A'C + BC.");

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=sthazard&seed=7');
  const set = practiceSet(7, 5, ['sthazard']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Static-1 hazards');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
