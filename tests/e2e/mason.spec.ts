import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Mason's gain formula lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test("Mason's gain formula lab: paths, loops, Δ, stepping, mistakes and practice", async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('mason');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 532');
  await page.getByTestId('lab-mason').click();
  await expect(page).toHaveURL(/\/lab\/mason$/);

  await expect(page.getByTestId('mg-answer')).toHaveText('C/R = G1G2G3 / (1 + G1H1 + G3H2 + G1G3H1H2), from 1 forward path and 2 loops (1 non-touching pair).');
  await expect(page.getByTestId('mg-line').nth(1)).toHaveText('Loops: L1 = −G1H1 (y1 → y2 → y1); L2 = −G3H2 (y3 → y4 → y3)');
  await expect(page.getByTestId('mg-line').nth(3)).toHaveText('Δ = 1 − ΣL + Σ(pairs) = 1 + G1H1 + G3H2 + G1G3H1H2');
  await expect(page.getByTestId('lab-note')).toHaveText('Forward path P1: R → y1 → y2 → y3 → y4 → C, gain G1G2G3. It touches every loop, so Δ1 = 1.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Loop L1: y1 → y2 → y1, gain −G1H1. It does not touch L2.');
  await both(page, '/lab/mason two loops', findings);

  await page.getByTestId('mg-example-1').click();
  await expect(page.getByTestId('mg-answer')).toHaveText('C/R = (G4G5 + G1G2G3 + G2G4G5H1) / (1 + G2H1 + G4G5H2 + G1G2G3H2 + G2G4G5H1H2), from 2 forward paths and 3 loops (1 non-touching pair).');
  await expect(page.getByTestId('mg-line').nth(5)).toHaveText('Δ2 = 1 + G2H1 (loops not touching P2: L3)');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Forward path P2: R → y1 → y4 → C, gain G4G5. Loops it does not touch: L3, so Δ2 = 1 + G2H1.');
  await page.getByTestId('mg-example-2').click();
  await expect(page.getByTestId('mg-answer')).toHaveText('d/R = 5.333, from 1 forward path and 4 loops (3 non-touching pairs).');
  await expect(page.getByTestId('mg-line').nth(3)).toHaveText('Δ = 1 − ΣL + Σ(pairs) = 4.5');
  await both(page, '/lab/mason numbers', findings);
  await page.getByTestId('mg-example-3').click();
  await expect(page.getByTestId('mg-line').nth(2)).toHaveText('Non-touching loops: none; every pair of loops shares a node');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Loop L3: y2 → y2, gain −H2. It touches every other loop.');

  // Mistakes keep the last answer.
  await page.getByTestId('mg-input').fill('Z');
  await expect(page.getByTestId('mg-error')).toHaveText('The input node "Z" is not in any branch. Showing the last answer that worked.');
  await expect(page.getByTestId('mg-answer')).toHaveText('C/R = G1G2 / (1 + H2 + G1H1 + G2H3), from 1 forward path and 3 loops.');
  await page.getByTestId('mg-input').fill('R');
  await page.getByTestId('mg-branches').fill('R a 2\na C 1/2');
  await expect(page.getByTestId('mg-error')).toHaveText('"1/2" is not a gain. Use a number (-0.5) or symbols such as G1, -H2, 2K or G1*H1. Showing the last answer that worked.');
  await page.getByTestId('mg-branches').fill('R a 2\na C 3\nR C 1\nC a -0.5');
  await expect(page.getByTestId('mg-error')).toHaveCount(0);
  await expect(page.getByTestId('mg-answer')).toHaveText('C/R = 2.8, from 2 forward paths and 1 loop.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=mason&seed=7');
  const set = practiceSet(7, 5, ['mason']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText("Mason's gain formula");
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
