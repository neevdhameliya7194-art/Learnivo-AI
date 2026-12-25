import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Brooks's law lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Brooks’s law lab: paths, output before and after, break-even, best team, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('brooks');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 718');
  await page.getByTestId('lab-team').click();
  await expect(page).toHaveURL(/\/lab\/brooks$/);

  await expect(page.getByTestId('bl-answer')).toHaveText('Adding 2 people to a team of 4 raises the communication paths from 6 to 15 and takes the team’s output from 18500 to 17930 LOC a year: 570 lower. The newcomers add 1680, and the 9 new paths cost 2250.');
  await expect(page.getByTestId('bl-step-0')).toHaveText('Paths before = n(n − 1)/2 = 4 × 3 / 2 = 6');
  await expect(page.getByTestId('bl-step-1')).toHaveText('Output before = 4 × 5000 − 6 × 250 = 18500 LOC a year');
  await expect(page.getByTestId('bl-step-2')).toHaveText('Paths after = 6 × 5 / 2 = 15, so 9 new paths');
  await expect(page.getByTestId('bl-step-3')).toHaveText('Output after = 4 × 5000 + 2 × 840 − 15 × 250 = 17930 LOC a year');
  await expect(page.getByTestId('bl-step-4')).toHaveText('Break-even: each newcomer must produce more than 9 × 250 / 2 = 1125 LOC a year to pay for the new paths.');
  await expect(page.getByTestId('bl-step-5')).toHaveText('With everyone at 5000 LOC a year, output is highest at a team of 20 (52500 LOC a year); a bigger team produces no more.');
  await expect(page.getByTestId('bl-table')).toContainText('52500');
  await both(page, '/lab/brooks textbook', findings);

  await page.getByTestId('bl-example-1').click();
  await expect(page.getByTestId('bl-answer')).toHaveText('A team of 6 has 15 communication paths and produces 26250 LOC a year: 30000 from its people less 3750 lost to communication.');
  await expect(page.getByTestId('bl-step-3')).toHaveCount(0);
  await both(page, '/lab/brooks team as it is', findings);

  await page.getByTestId('bl-example-2').click();
  await expect(page.getByTestId('bl-answer')).toHaveText('Adding 1 person to a team of 4 raises the communication paths from 6 to 10 and takes the team’s output from 18500 to 20500 LOC a year: 2000 higher. The newcomers add 3000, and the 4 new paths cost 1000.');

  await page.getByTestId('bl-example-3').click();
  await expect(page.getByTestId('bl-answer')).toHaveText('Adding 8 people to a team of 10 raises the communication paths from 45 to 153 and takes the team’s output from 26500 to 6100 LOC a year: 20400 lower. The newcomers add 12000, and the 108 new paths cost 32400.');
  await expect(page.getByTestId('bl-step-4')).toHaveText('Break-even: each newcomer must produce more than 108 × 300 / 8 = 4050 LOC a year to pay for the new paths.');
  await expect(page.getByTestId('bl-step-5')).toHaveText('With everyone at 4000 LOC a year, output is highest at a team of 14 (28700 LOC a year); a bigger team produces no more.');
  await both(page, '/lab/brooks big team', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('bl-team').fill('20');
  await expect(page.getByTestId('bl-error')).toHaveText('Use a team of 2 to 12 people. Showing the last answer that worked.');
  await expect(page.getByTestId('bl-answer')).toContainText('Adding 8 people to a team of 10');
  await page.getByTestId('bl-team').fill('5');
  await expect(page.getByTestId('bl-error')).toHaveCount(0);
  await expect(page.getByTestId('bl-answer')).toHaveText('Adding 8 people to a team of 5 raises the communication paths from 10 to 78 and takes the team’s output from 17000 to 8600 LOC a year: 8400 lower. The newcomers add 12000, and the 68 new paths cost 20400.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=brooks&seed=7');
  const set = practiceSet(7, 5, ['brooks']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Brooks’s law: communication paths');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
