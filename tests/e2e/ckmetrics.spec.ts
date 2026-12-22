import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Chidamber–Kemerer metrics lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Chidamber–Kemerer lab: DIT, NOC, WMC and CBO, a deep tree, a god class, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('weighted methods');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 503');
  await page.getByTestId('lab-chidamber–kemerer').click();
  await expect(page).toHaveURL(/\/lab\/ckmetrics$/);

  await expect(page.getByTestId('ck-answer')).toHaveText('Deepest class: RoundedSquare at DIT 2; most coupled: Point with CBO 3; heaviest: Canvas with WMC 6.');
  await expect(page.getByTestId('ck-line').nth(4)).toHaveText('RoundedSquare: DIT 2 (RoundedSquare → Square → Shape), NOC 0, WMC 4, CBO 0');
  await expect(page.getByTestId('ck-line').nth(5)).toHaveText('Point: DIT 0 (a root), NOC 0, WMC 2, CBO 3 (Circle, Square, Canvas)');
  await both(page, '/lab/ckmetrics drawing', findings);

  await page.getByTestId('ck-example-1').click();
  await expect(page.getByTestId('ck-answer')).toHaveText('Deepest class: EBook at DIT 2; most coupled: Loan with CBO 3; heaviest: Member with WMC 6.');
  await expect(page.getByTestId('ck-line').nth(10)).toHaveText('Heaviest: WMC 6 (Member), average 3.875. Most coupled: CBO 3 (Loan), average 1');

  await page.getByTestId('ck-example-2').click();
  await expect(page.getByTestId('ck-answer')).toHaveText('Deepest class: Level5 at DIT 5; most coupled: Level5, Helper with CBO 1; heaviest: Level5 with WMC 4.');
  await both(page, '/lab/ckmetrics deep', findings);

  await page.getByTestId('ck-example-3').click();
  await expect(page.getByTestId('ck-answer')).toHaveText('No inheritance; most coupled: Controller with CBO 6; heaviest: Controller with WMC 40.');

  // Mistakes keep the last answer.
  await page.getByTestId('ck-input').fill('A : B\nB : A');
  await expect(page.getByTestId('ck-error')).toContainText('The inheritance loops back on itself through A');
  await expect(page.getByTestId('ck-answer')).toHaveText('No inheritance; most coupled: Controller with CBO 6; heaviest: Controller with WMC 40.');
  await page.getByTestId('ck-input').fill('A\nB : A ; 3 ; C');
  await expect(page.getByTestId('ck-error')).toContainText('B uses C, which is not in the list: add a line for it.');
  await page.getByTestId('ck-input').fill('A\nB : A ; 3 ; C\nC ; 1');
  await expect(page.getByTestId('ck-error')).toHaveCount(0);
  await expect(page.getByTestId('ck-answer')).toHaveText('Deepest class: B at DIT 1; most coupled: B, C with CBO 1; heaviest: B with WMC 3.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=ckmetrics&seed=7');
  const set = practiceSet(7, 5, ['ckmetrics']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Chidamber–Kemerer metrics');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
