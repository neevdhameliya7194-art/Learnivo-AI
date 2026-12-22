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

test('CMOS complex gate lab: pull-up and pull-down networks, switches, widths, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('aoi');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 526');
  await page.getByTestId('lab-cmos').click();
  await expect(page).toHaveURL(/\/lab\/cmosgate$/);

  await expect(page.getByTestId('cg-answer')).toHaveText('F = (AB + C)′ needs 6 transistors: 3 nMOS and 3 pMOS. It is an AOI21 gate.');
  await expect(page.getByTestId('cg-state')).toHaveText('A = 0, B = 0, C = 0: 0 nMOS and 3 pMOS are on. The pull-up network has a path to VDD, so F = 1.');
  await page.getByTestId('cg-in-C').click();
  await expect(page.getByTestId('cg-state')).toHaveText('A = 0, B = 0, C = 1: 1 nMOS and 2 pMOS are on. The pull-down network has a path to ground, so F = 0.');
  await expect(page.getByTestId('cg-widths')).toHaveText('Widths that drive like a unit inverter (nMOS 1, pMOS 2): nMOS A 2, B 2, C 1; pMOS A 4, B 4, C 4.');
  await both(page, '/lab/cmosgate aoi', findings);

  await page.getByTestId('cg-example-4').click();
  await expect(page.getByTestId('cg-answer')).toHaveText('F = ((A + B)C + D)′ needs 8 transistors: 4 nMOS and 4 pMOS.');
  await expect(page.getByTestId('cg-line').nth(2)).toHaveText('Longest path: 2 nMOS in series to ground, 3 pMOS in series to VDD.');
  await both(page, '/lab/cmosgate larger', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('cg-text').fill("A'B");
  await expect(page.getByTestId('cg-error')).toHaveText('Leave out complements: the gate itself inverts the whole expression. Showing the last answer that worked.');
  await expect(page.getByTestId('cg-answer')).toContainText('needs 8 transistors');
  await page.getByTestId('cg-text').fill('AB');
  await expect(page.getByTestId('cg-error')).toHaveCount(0);
  await expect(page.getByTestId('cg-answer')).toHaveText('F = (AB)′ needs 4 transistors: 2 nMOS and 2 pMOS. It is a NAND2 gate.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=cmosgate&seed=7');
  const set = practiceSet(7, 5, ['cmosgate']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('CMOS complex gates');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
