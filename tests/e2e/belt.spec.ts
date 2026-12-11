import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The belt drive lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Belt drive lab: crossed and open belts, tensions, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('belt');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 143');
  await page.getByTestId('lab-belt').click();
  await expect(page).toHaveURL(/\/lab\/belt$/);

  await expect(page.getByTestId('bt-answer')).toHaveText('Driven pulley 450 rpm; belt 4.975 m; 199.2° of contact; 6.103 kW.');
  await expect(page.getByTestId('bt-line').nth(2)).toHaveText('Crossed belt: sin φ = (r1 + r2)/x = 0.1667, so θ = 180° + 2φ = 199.2° on both pulleys');
  await expect(page.getByTestId('bt-line').nth(6)).toHaveText('T2 = T1 ÷ 2.838 = 704.8 N; power = (T1 − T2)v = 6.103 kW');
  await both(page, '/lab/belt crossed', findings);

  await page.getByTestId('bt-example-1').click();
  await expect(page.getByTestId('bt-answer')).toHaveText('Driven pulley 465.6 rpm; belt 3.69 m; 160.8° of contact; 21.87 kW.');
  await expect(page.getByTestId('bt-line').nth(5)).toHaveText('Centrifugal tension Tc = mv² = 0.8 × 15.08² = 181.9 N, so T1 = 2500 − 181.9 = 2318 N');
  await expect(page.getByTestId('bt-line').nth(7)).toHaveText('Most power when Tc = Tmax/3, at v = √(Tmax/3m) = 32.27 m/s (this drive runs at 15.08 m/s)');
  await both(page, '/lab/belt open', findings);
  await page.getByTestId('bt-kind-cross').click();
  await expect(page.getByTestId('bt-line').nth(2)).toContainText('Crossed belt: sin φ = (r1 + r2)/x = 0.3333');

  // Mistakes keep the last answer.
  await page.getByTestId('bt-c').fill('300');
  await expect(page.getByTestId('bt-error')).toContainText('A crossed belt needs a centre distance larger than the two radii added together.');
  await expect(page.getByTestId('bt-line').nth(2)).toContainText('0.3333');
  await page.getByTestId('bt-c').fill('1200');
  await expect(page.getByTestId('bt-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=belt&seed=7');
  const set = practiceSet(7, 5, ['belt']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Belt drives');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
