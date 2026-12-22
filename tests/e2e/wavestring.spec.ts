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

test('wave equation lab: harmonics, moments of a period, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('plucked');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 544');
  await page.getByTestId('lab-wave').click();
  await expect(page).toHaveURL(/\/lab\/wavestring$/);

  await expect(page.getByTestId('ws-answer')).toHaveText('The string sounds at 100 Hz and repeats every 0.01 s. The first harmonic swings 8.106 mm each way, and harmonic 2 is missing.');
  await expect(page.getByTestId('lab-note')).toHaveText('t = 0 s, the start. 3 harmonics are within 0.9937 mm of the true shape.');
  await expect(page.getByTestId('ws-line').nth(2)).toHaveText('Compared with b₁: b₂ 0%, b₃ −11.11%, b₄ 0%, b₅ 4%.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('t = 0.000625 s, 0.0625 of a period. 3 harmonics are within 0.4495 mm of the true shape.');
  await both(page, '/lab/wavestring middle', findings);

  await page.getByTestId('ws-example-1').click();
  for (let i = 0; i < 4; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('ws-answer')).toContainText('sounds at 110 Hz');
  await expect(page.getByTestId('ws-line').nth(4)).toHaveText('Of the first 12 harmonics, 5, 10 are missing: the string is pulled exactly where they stand still.');
  await expect(page.getByTestId('lab-note')).toHaveText('t = 0.002273 s, 0.25 of a period. 6 harmonics are within 0.1473 mm of the true shape.');
  await both(page, '/lab/wavestring guitar', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ws-height').fill('40');
  await expect(page.getByTestId('ws-error')).toHaveText('That pull is too steep. The equation needs a small slope, so keep the pull below a fifth of the distance to the nearer end. Showing the last answer that worked.');
  await expect(page.getByTestId('ws-answer')).toContainText('sounds at 110 Hz');
  await page.getByTestId('ws-height').fill('3');
  await expect(page.getByTestId('ws-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=wavestring&seed=7');
  const set = practiceSet(7, 5, ['wavestring']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Wave equation on a string');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
