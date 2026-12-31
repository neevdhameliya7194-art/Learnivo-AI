import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Picard lab: rounds, curves, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('successive approximations');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 800');
  await page.getByTestId('lab-picard’s').click();
  await expect(page).toHaveURL(/\/lab\/picard$/);

  await expect(page.getByTestId('pcd-answer')).toHaveText('After 4 rounds, y(1) ≈ 3.425. The true value is 3.4366.');
  await expect(page.getByTestId('lab-note')).toHaveText('Begin with the flat line y = 1: the starting value everywhere.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Put round 0 into f(x, y) and integrate from the start: y = 1 + x + 1/2·x². Up to power 1, the next round changes nothing.');
  await page.getByTestId('lab-next').click();
  await both(page, '/lab/picard x plus y', findings);
  await page.getByTestId('pcd-example-2').click();
  await expect(page.getByTestId('pcd-answer')).toHaveText('After 3 rounds, y(1) ≈ 0.35019. The true value is 0.35023.');
  await page.getByTestId('pcd-example-3').click();
  await expect(page.getByTestId('pcd-answer')).toHaveText('After 4 rounds, y(1.2) ≈ 2.3932. The true value is 2.5722.');
  await page.getByTestId('pcd-at').fill('2');
  await expect(page.getByTestId('pcd-answer')).toContainText('The true solution runs away to infinity before this point.');
  // Mistakes keep the last answer.
  await page.getByTestId('pcd-f').fill('sin(x)');
  await expect(page.getByTestId('pcd-error')).toHaveText('"sin(x)" is not a term such as 3, 2x, y^2 or x y. Showing the last answer that worked.');
  await expect(page.getByTestId('pcd-answer')).toContainText('After 4 rounds, y(2) ≈ 31.202.');
  await page.getByTestId('pcd-f').fill('2x - y');
  await expect(page.getByTestId('pcd-error')).toHaveCount(0);
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await both(page, '/lab/picard falling at first', findings);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=picard&seed=7');
  const set = practiceSet(7, 5, ['picard']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Picard’s successive approximations');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
