import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The register renaming lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}


test('Register renaming lab: RAW, WAR and WAW, renamed code, chains, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('renaming');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 487');
  await page.getByTestId('lab-data').click();
  await expect(page).toHaveURL(/\/lab\/renaming$/);

  await expect(page.getByTestId('rn-answer')).toHaveText('3 RAW, 2 WAR and 1 WAW. Renaming removes the 3 name dependences, cutting the longest chain from 4 instructions to 3.');
  await expect(page.getByTestId('rn-map')).toHaveText('At the end: F0 is in T1, F6 is in T4, F8 is in T3.');
  await expect(page.getByTestId('rn-deps')).toContainText('WAR');
  await expect(page.getByTestId('rn-renamed')).toContainText('MUL T4, F10, T3');
  await expect(page.getByTestId('rn-chain')).toHaveText('Longest chain: 4 before renaming, 3 after.');
  await both(page, '/lab/renaming textbook', findings);
  await page.getByTestId('rn-after').click();
  await expect(page.getByRole('img', { name: /^Renamed code with 3 dependences/ })).toBeVisible();
  await both(page, '/lab/renaming after', findings);

  await page.getByTestId('rn-example-1').click();
  await expect(page.getByTestId('rn-answer')).toHaveText('4 RAW, 1 WAR and 1 WAW. Renaming removes the 2 name dependences, cutting the longest chain from 5 instructions to 3.');
  await page.getByTestId('rn-example-2').click();
  await expect(page.getByTestId('rn-answer')).toHaveText('3 RAW and no WAR or WAW, so renaming changes no order: the longest chain stays 2 instructions.');

  // Mistakes keep the last answer.
  await page.getByTestId('rn-code').fill('ADD R1, R2, R3\nNOP');
  await expect(page.getByTestId('rn-error')).toHaveText('Line 2: NOP uses no register. Name registers R0 to R99 or F0 to F99. Showing the last answer that worked.');
  await expect(page.getByTestId('rn-answer')).toContainText('3 RAW and no WAR or WAW');
  await page.getByTestId('rn-code').fill('ADD R1, R2, R3\nSUB R2, R1, R4\nMUL R1, R2, R5');
  await expect(page.getByTestId('rn-error')).toHaveCount(0);
  await expect(page.getByTestId('rn-answer')).toHaveText('2 RAW, 2 WAR and 1 WAW. Renaming removes the 3 name dependences, though the longest chain stays 3 instructions.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=renaming&seed=7');
  const set = practiceSet(7, 5, ['renaming']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Data dependences and renaming');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
