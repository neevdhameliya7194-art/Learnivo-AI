import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The class cohesion lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('class cohesion lab: CK LCOM, groups, LCOM*, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('cohesion');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 536');
  await page.getByTestId('lab-class').click();
  await expect(page).toHaveURL(/\/lab\/lcom$/);

  await expect(page.getByTestId('lcom-answer')).toHaveText('LCOM = max(2 − 1, 0) = 1; the methods fall into 2 separate groups, so the class does more than one job and could be split along them.');
  await expect(page.getByTestId('lcom-summary')).toHaveText('2 connected groups (LCOM3); Henderson-Sellers LCOM* = 0.8125.');
  await expect(page.getByTestId('lcom-line-3')).toHaveText('Methods joined by shared attributes form 2 groups: {M1, M2}, {M3}.');
  await expect(page.getByTestId('lcom-table')).toContainText('a, b, e');
  await both(page, '/lab/lcom CK example', findings);

  await page.getByTestId('lcom-example-1').click();
  await expect(page.getByTestId('lcom-answer')).toHaveText('LCOM = max(4 − 6, 0) = 0; every method is connected through shared attributes, so the class is cohesive.');
  await expect(page.getByTestId('lcom-line-5')).toHaveText('Henderson-Sellers LCOM* = (2.25 − 5) / (1 − 5) = 0.6875 (0 = fully cohesive, 1 = no sharing).');
  await page.getByTestId('lcom-example-2').click();
  await expect(page.getByTestId('lcom-line-3')).toHaveText('Methods joined by shared attributes form 3 groups: {getName, setName}, {getAge, setAge}, {save, load}.');
  await both(page, '/lab/lcom three groups', findings);
  await page.getByTestId('lcom-example-3').click();
  await expect(page.getByTestId('lcom-answer')).toHaveText(
    'LCOM = max(6 − 4, 0) = 2; the methods still form one connected group, so splitting would cut shared data; the class is only loosely cohesive.',
  );

  // Mistakes keep the last answer.
  await page.getByTestId('lcom-input').fill('m1: a\nm1: b');
  await expect(page.getByTestId('lcom-error')).toHaveText('The method m1 is listed twice. Showing the last answer that worked.');
  await expect(page.getByTestId('lcom-answer')).toContainText('LCOM = max(6 − 4, 0) = 2');
  await page.getByTestId('lcom-input').fill('m1: a\nm2 b');
  await expect(page.getByTestId('lcom-error')).toContainText('"m2 b" needs a colon after the method name');
  await page.getByTestId('lcom-input').fill('area: w, h\nperimeter: w, h\nscale: w, h');
  await expect(page.getByTestId('lcom-error')).toHaveCount(0);
  await expect(page.getByTestId('lcom-summary')).toHaveText('1 connected group (LCOM3); Henderson-Sellers LCOM* = 0.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=lcom&seed=7');
  const set = practiceSet(7, 5, ['lcom']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Class cohesion (LCOM)');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
