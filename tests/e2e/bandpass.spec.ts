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

test('Bandpass sampling lab: allowed rates, reversed bands, overlap, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('undersampling');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 780');
  await page.getByTestId('lab-bandpass').click();
  await expect(page).toHaveURL(/\/lab\/bandpass$/);

  await expect(page.getByTestId('bp-answer')).toHaveText('17.5 MHz works: the band lands on 2.5 to 7.5 MHz, with no overlap.');
  await expect(page.getByTestId('bp-step-2')).toHaveText('2. The whole band lies in zone 3, so nothing overlaps. Odd zones keep their order.');
  await expect(page.getByTestId('bp-step-3')).toHaveText('3. The tone at 21 MHz appears at 3.5 MHz, its distance from the nearest multiple of 17.5 MHz.');
  await expect(page.getByTestId('bp-count')).toHaveText('Bandwidth B = 5 MHz, and fH ÷ B = 5, so n goes from 1 to 5. The lowest rate is 10 MHz.');
  await both(page, '/lab/bandpass 20 to 25 MHz', findings);
  await page.getByTestId('bp-example-1').click();
  await expect(page.getByTestId('bp-answer')).toHaveText('30 MHz works: the band lands on 5 to 10 MHz, reversed, with no overlap.');
  await page.getByTestId('bp-example-2').click();
  await expect(page.getByTestId('bp-answer')).toHaveText('22 MHz does not work: the band folds onto itself at 22 MHz.');
  await expect(page.getByTestId('bp-step-2')).toContainText('A zone edge falls inside the band at 22 MHz');
  await both(page, '/lab/bandpass bad rate', findings);
  await page.getByTestId('bp-example-3').click();
  await expect(page.getByTestId('bp-answer')).toHaveText('43.5 MHz works: the band lands on 1 to 21 MHz, with no overlap.');
  await both(page, '/lab/bandpass fm radio', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('bp-tone').fill('200');
  await expect(page.getByTestId('bp-error')).toHaveText('The test tone must lie inside the band, 88 to 108 MHz. Showing the last answer that worked.');
  await expect(page.getByTestId('bp-answer')).toContainText('43.5 MHz works');
  await page.getByTestId('bp-tone').fill('100');
  await expect(page.getByTestId('bp-error')).toHaveCount(0);
  await expect(page.getByTestId('bp-step-3')).toContainText('The tone at 100 MHz appears at 13 MHz');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=bandpass&seed=7');
  const set = practiceSet(7, 5, ['bandpass']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Bandpass sampling');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
