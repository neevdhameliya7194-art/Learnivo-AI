import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The state-space lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('State-space lab: Kalman tests, transfer function, cancellation, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('kalman rank');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 491');
  await page.getByTestId('lab-state').click();
  await expect(page).toHaveURL(/\/lab\/statespace$/);

  await expect(page.getByTestId('ss-answer')).toHaveText('Controllable (rank Qc = 2 of 2) and observable (rank Qo = 2 of 2); the system is stable.');
  await expect(page.getByTestId('ss-g')).toHaveText('G(s) = (1) ÷ (s² + 3s + 2)');
  await expect(page.getByTestId('ss-steps')).toContainText('det(sI − A) = s² + 3s + 2, so the poles (eigenvalues of A) are −1 and −2.');
  await expect(page.getByTestId('ss-qc')).toContainText('−3');
  await both(page, '/lab/statespace canonical', findings);

  await page.getByTestId('ss-example-1').click();
  await expect(page.getByTestId('ss-answer')).toHaveText('Not controllable (rank Qc = 1 of 2) and observable (rank Qo = 2 of 2); the system is stable.');
  await expect(page.getByTestId('ss-steps')).toContainText('The zero at −2 cancels the pole there: that mode is uncontrollable, so it never shows in G(s), which has lower order than A.');
  await both(page, '/lab/statespace uncontrollable', findings);

  await page.getByTestId('ss-example-2').click();
  await expect(page.getByTestId('ss-answer')).toHaveText('Controllable (rank Qc = 2 of 2) and not observable (rank Qo = 1 of 2); the system is stable.');
  await page.getByTestId('ss-example-3').click();
  await expect(page.getByTestId('ss-g')).toHaveText('G(s) = (1) ÷ (s³ + 6s² + 11s + 6)');
  await expect(page.getByTestId('ss-steps')).toContainText('Qc = [B AB A²B] = [0 0 1; 0 1 −6; 1 −6 25], rank 3 of 3: controllable.');

  // Mistakes keep the last answer.
  await page.getByTestId('ss-b').fill('0; 1');
  await expect(page.getByTestId('ss-error')).toContainText('B must be a column of 3 numbers, such as 0; 0; 1.');
  await expect(page.getByTestId('ss-g')).toHaveText('G(s) = (1) ÷ (s³ + 6s² + 11s + 6)');
  await page.getByTestId('ss-a').fill('0 1; -4 0');
  await page.getByTestId('ss-c').fill('1 0');
  await expect(page.getByTestId('ss-error')).toHaveCount(0);
  await expect(page.getByTestId('ss-answer')).toHaveText('Controllable (rank Qc = 2 of 2) and observable (rank Qo = 2 of 2); the system is marginally stable at best.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=statespace&seed=7');
  const set = practiceSet(7, 5, ['statespace']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Controllability and observability');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
