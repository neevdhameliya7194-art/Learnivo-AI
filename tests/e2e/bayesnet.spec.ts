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

test('Bayesian network lab: burglar alarm, facts, explaining away, blocked paths, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('explaining away');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 556');
  await page.getByTestId('lab-bayesian').click();
  await expect(page).toHaveURL(/\/lab\/bayesnet$/);

  await expect(page.getByTestId('bn-answer')).toHaveText('P(Burglary | John, Mary) = 0.2842. Without the facts it was 0.001.');
  await expect(page.getByTestId('bn-line').nth(2)).toHaveText('P(Burglary | John, Mary) = 0.0005922 ÷ (0.0005922 + 0.001492) = 0.2842.');
  await both(page, '/lab/bayesnet alarm', findings);

  // Facts turn from unknown to true to false; an earthquake explains the alarm away.
  await page.getByTestId('bn-fact-Alarm').click();
  await expect(page.getByTestId('bn-answer')).toHaveText('P(Burglary | Alarm, John, Mary) = 0.3736. Without the facts it was 0.001.');
  await page.getByTestId('bn-fact-Quake').click();
  await expect(page.getByTestId('bn-answer')).toContainText('P(Burglary | Quake, Alarm, John, Mary) = 0.003268.');
  await page.getByTestId('bn-ask-Mary').click();
  await expect(page.getByTestId('bn-answer')).toHaveText('Mary is already known to be true. Choose another question.');

  await page.getByTestId('bn-example-1').click();
  await expect(page.getByTestId('bn-answer')).toHaveText('P(Rain | Wet) = 0.3577. Without the facts it was 0.2.');
  await expect(page.getByTestId('bn-term')).toHaveCount(4);
  await page.getByTestId('bn-example-2').click();
  await expect(page.getByTestId('bn-answer')).toContainText('= 0.6333.');
  await page.getByTestId('bn-example-3').click();
  await expect(page.getByTestId('bn-line').nth(4)).toHaveText('Learning Study would not change this answer: every path to Marks is blocked.');
  await both(page, '/lab/bayesnet blocked', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('bn-text').fill('Study = 0.6\nGrasp | Study = 0.8');
  await expect(page.getByTestId('bn-error')).toHaveText('Grasp needs 2 numbers, one for each case of its parents (T, F). Showing the last answer that worked.');
  await expect(page.getByTestId('bn-answer')).toContainText('P(Marks | Grasp) = 0.9.');
  await page.getByTestId('bn-text').fill('Study = 0.6\nGrasp | Study = 0.8 0.3');
  await expect(page.getByTestId('bn-error')).toHaveCount(0);
  await page.getByTestId('bn-ask-Study').click();
  await expect(page.getByTestId('bn-answer')).toHaveText('P(Study | Grasp) = 0.8. Without the facts it was 0.6.');
  await page.screenshot({ path: 'test-results/bayesnet.png', fullPage: true });

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=bayesnet&seed=7');
  const set = practiceSet(7, 5, ['bayesnet']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Bayesian network');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
