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

test('functional completeness lab: five classes, formulas, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('self-dual');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 694');
  await page.getByTestId('lab-functional').click();
  await expect(page).toHaveURL(/\/lab\/postclass$/);

  await expect(page.getByTestId('pc-answer')).toHaveText('Yes, {NAND} is functionally complete: it can build every Boolean function.');
  await expect(page.getByTestId('pc-grid')).toHaveAttribute('aria-label', 'NAND is in no class.');
  await expect(page.getByTestId('pc-line')).toHaveText('T0 (keeps 0): NAND is not in it. NAND(0, 0) = 1, so it does not keep 0.');
  await expect(page.getByTestId('pc-formula').nth(2)).toHaveText('x OR y = NAND(NAND(x, x), NAND(y, y))');
  await expect(page.getByTestId('pc-reach')).toHaveText('Your set can build 16 of the 16 functions of x and y.');
  await both(page, '/lab/postclass nand', findings);

  await page.getByTestId('pc-example-1').click();
  await expect(page.getByTestId('pc-answer')).toHaveText('No, {AND, OR} is not functionally complete: every gate gives 0 when all inputs are 0, so a function such as NOT, which gives 1 there, can never be built.');
  await page.getByTestId('pc-class-mono').click();
  await expect(page.getByTestId('pc-line')).toHaveText('M (monotone): all gates are in it, so nothing outside this class can ever be built.');
  await expect(page.getByTestId('pc-reach')).toHaveText('Your set can build 4 of the 16 functions of x and y.');
  await both(page, '/lab/postclass and-or', findings);
  await page.getByTestId('pc-example-4').click();
  await expect(page.getByTestId('pc-answer')).toHaveText('No, {MAJ, NOT} is not functionally complete: every gate is self-dual, so a function such as AND, which is not, can never be built.');
  await page.getByTestId('pc-class-linear').click();
  await expect(page.getByTestId('pc-why').first()).toHaveText('MAJ: MAJ = ab ⊕ ac ⊕ bc. It has the product ab, so it is not linear.');

  // Mistakes keep the last answer.
  await page.getByTestId('pc-text').fill('MAJ 011');
  await expect(page.getByTestId('pc-error')).toHaveText('The truth table 011 has 3 values. It must have 2, 4 or 8. Showing the last answer that worked.');
  await expect(page.getByTestId('pc-answer')).toContainText('{MAJ, NOT}');
  await page.getByTestId('pc-text').fill('0010 1');
  await expect(page.getByTestId('pc-error')).toHaveCount(0);
  await expect(page.getByTestId('pc-answer')).toHaveText('Yes, {f0010, 1} is functionally complete: it can build every Boolean function.');
  await both(page, '/lab/postclass own gate', findings);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=postclass&seed=7');
  const set = practiceSet(7, 5, ['postclass']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Functional completeness');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
