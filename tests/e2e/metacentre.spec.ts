import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The metacentric height lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Metacentric height lab: block, unstable cylinder, given G, tilting test, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('metacentric');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 344');
  await page.getByTestId('lab-metacentric').click();
  await expect(page).toHaveURL(/\/lab\/metacentre$/);

  await expect(page.getByTestId('mc-answer')).toHaveText('GM = 0.02881 m: stable (the metacentre is above the centre of gravity).');
  await expect(page.getByTestId('mc-line').nth(0)).toHaveText('Weight = buoyancy: 0.7 × H = 1 × d, so the draft d = 0.8 × 0.7 ÷ 1 = 0.56 m');
  await expect(page.getByTestId('mc-line').nth(3)).toHaveText('BM = I ÷ V = 0.1667 ÷ 1.12 = 0.1488 m');
  await both(page, '/lab/metacentre block', findings);

  await page.getByTestId('mc-example-1').click();
  await expect(page.getByTestId('mc-answer')).toHaveText('GM = −0.3833 m: unstable (the metacentre is below the centre of gravity, so it capsizes).');
  await expect(page.getByTestId('mc-line').nth(6)).toHaveText('Righting moment at 5°: W GM sin θ = −9.885 kN·m (it overturns)');
  await both(page, '/lab/metacentre unstable', findings);
  await page.getByTestId('mc-example-2').click();
  await expect(page.getByTestId('mc-answer')).toHaveText('GM = 0.25 m: stable (the metacentre is above the centre of gravity).');
  await page.getByTestId('mc-example-3').click();
  await expect(page.getByTestId('mc-line').nth(4)).toHaveText('KB = d/2 = 0.3512 m; KG = 0.6 m (given)');
  await expect(page.getByTestId('mc-answer')).toHaveText('GM = 0.8189 m: stable (the metacentre is above the centre of gravity).');
  await page.getByTestId('mc-example-4').click();
  await expect(page.getByTestId('mc-answer')).toHaveText('GM = 0.999 m from the tilting test: stable (the metacentre is above the centre of gravity).');
  await expect(page.getByTestId('mc-line').nth(2)).toHaveText('GM = w x ÷ (W tan θ) = 2060 ÷ 2062 = 0.999 m');
  await both(page, '/lab/metacentre test', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('mc-example-0').click();
  await page.getByTestId('mc-kg').fill('0.9');
  await expect(page.getByTestId('mc-error')).toContainText('Keep KG, the height of G above the base (m) between 0 and 0.8.');
  await expect(page.getByTestId('mc-answer')).toContainText('GM = 0.02881 m');
  await page.getByTestId('mc-sb').fill('1.2');
  await expect(page.getByTestId('mc-error')).toContainText('A body as dense as the liquid or denser does not float');
  await page.getByTestId('mc-sb').fill('0.7');
  await page.getByTestId('mc-kg').fill('');
  await expect(page.getByTestId('mc-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=metacentre&seed=7');
  const set = practiceSet(7, 5, ['metacentre']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Metacentric height');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
