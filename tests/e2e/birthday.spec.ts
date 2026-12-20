import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The birthday problem lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Birthday problem lab: exact chance, approximation, needed group, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('birthday');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 435');
  await page.getByTestId('lab-birthday').click();
  await expect(page).toHaveURL(/\/lab\/birthday$/);

  await expect(page.getByTestId('bd-answer')).toHaveText('With 23 people and 365 days, the chance that at least two share a day is 50.73%. A 50% chance needs a group of 23.');
  await expect(page.getByTestId('bd-approx')).toHaveText('Approximation 1 − e^(−n(n − 1)/2d) = 50%. Expected pairs sharing a day: C(n, 2)/d = 0.6932. Quick estimate of the group for 50%: √(2d ln(1/(1 − p))) = 22.49.');
  await expect(page.getByTestId('bd-working')).toContainText('= 0.4927, so P(at least one match) = 1 − 0.4927 = 50.73%.');
  await both(page, '/lab/birthday 23 people', findings);

  await page.getByTestId('bd-example-2').click();
  await expect(page.getByTestId('bd-answer')).toHaveText('With 1,000 people and 1,000,000 days, the chance that at least two share a day is 39.33%. A 50% chance needs a group of 1,178.');
  await both(page, '/lab/birthday hashing', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('bd-target').fill('100');
  await expect(page.getByTestId('bd-error')).toContainText('The target chance is a percentage between 0 and 100, such as 50.');
  await expect(page.getByTestId('bd-answer')).toContainText('39.33%');
  await page.getByTestId('bd-target').fill('50');
  await page.getByTestId('bd-n').fill('400');
  await page.getByTestId('bd-d').fill('365');
  await expect(page.getByTestId('bd-error')).toHaveCount(0);
  await expect(page.getByTestId('bd-answer')).toHaveText('With 400 people and 365 days, the chance that at least two share a day is 100%. A 50% chance needs a group of 23.');
  await expect(page.getByTestId('bd-working')).toHaveText('There are more people (400) than days (365), so by the pigeonhole principle two must share: the chance is 100%.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=birthday&seed=7');
  const set = practiceSet(7, 5, ['birthday']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Birthday problem');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
