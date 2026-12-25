import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The resultant of forces lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Resultant of forces lab: components, quadrant, parallelogram law, Lami, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('equilibrant');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 712');
  await page.getByTestId('lab-resultant').click();
  await expect(page).toHaveURL(/\/lab\/resultant$/);

  await expect(page.getByTestId('rf-answer')).toHaveText('Resultant R = 143.1 N at 45.77° anticlockwise from +x (ΣFx = 99.82 N, ΣFy = 102.5 N). The equilibrant is 143.1 N at 225.8°.');
  await expect(page.getByTestId('rf-step-0')).toHaveText('ΣFx = 100 + 75 − 75.18 = 99.82 N');
  await expect(page.getByTestId('rf-step-1')).toHaveText('ΣFy = 0 + 129.9 − 27.36 = 102.5 N');
  await expect(page.getByTestId('rf-step-2')).toHaveText('R = √(ΣFx² + ΣFy²) = √(9965 + 10510) = 143.1 N');
  await expect(page.getByTestId('rf-step-3')).toHaveText('tan α = ΣFy / ΣFx with ΣFx positive and ΣFy positive, so α = 45.77° anticlockwise from +x.');
  await expect(page.getByTestId('rf-table')).toContainText('129.9');
  await both(page, '/lab/resultant three pulls', findings);

  await page.getByTestId('rf-example-1').click();
  await expect(page.getByTestId('rf-answer')).toHaveText('Resultant R = 50 N at 53.13° anticlockwise from +x (ΣFx = 30 N, ΣFy = 40 N). The equilibrant is 50 N at 233.1°.');
  await expect(page.getByTestId('rf-step-4')).toHaveText('Parallelogram law: the angle between the two forces is φ = 90°, and √(P² + Q² + 2PQ cos φ) = 50 N, the same R.');

  await page.getByTestId('rf-example-2').click();
  await expect(page.getByTestId('rf-answer')).toHaveText('The forces balance: ΣFx = 0 and ΣFy = 0, so the resultant is zero and the force polygon closes.');
  await expect(page.getByTestId('rf-step-3')).toHaveText('Lami’s theorem: F1/sin 120° = F2/sin 120° = F3/sin 120° = 115.5, each force over the sine of the angle between the other two.');
  await both(page, '/lab/resultant balanced', findings);

  await page.getByTestId('rf-example-3').click();
  await expect(page.getByTestId('rf-answer')).toHaveText('Resultant R = 14.66 N at 212.1° anticlockwise from +x (ΣFx = −12.43 N, ΣFy = −7.785 N). The equilibrant is 14.66 N at 32.07°.');
  await expect(page.getByTestId('rf-step-3')).toHaveText('tan α = ΣFy / ΣFx with ΣFx negative and ΣFy negative, so α = 212.1° anticlockwise from +x.');
  await both(page, '/lab/resultant four forces', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('rf-forces').fill('100 0; −50 30');
  await expect(page.getByTestId('rf-error')).toHaveText('A force needs a size above 0. To turn a force round, add 180° to its angle. Showing the last answer that worked.');
  await expect(page.getByTestId('rf-answer')).toContainText('Resultant R = 14.66 N');
  await page.getByTestId('rf-forces').fill('60 0; 60 120');
  await expect(page.getByTestId('rf-error')).toHaveCount(0);
  await expect(page.getByTestId('rf-answer')).toHaveText('Resultant R = 60 N at 60° anticlockwise from +x (ΣFx = 30 N, ΣFy = 51.96 N). The equilibrant is 60 N at 240°.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=resultant&seed=7');
  const set = practiceSet(7, 5, ['resultant']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Resultant of concurrent forces');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
