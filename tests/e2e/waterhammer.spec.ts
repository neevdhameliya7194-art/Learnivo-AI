import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The water hammer lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Water hammer lab: sudden and gradual closure, rigid and elastic pipes, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('joukowsky');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 521');
  await page.getByTestId('lab-water').click();
  await expect(page).toHaveURL(/\/lab\/waterhammer$/);

  await expect(page.getByTestId('wh-answer')).toHaveText('Shutting the valve instantly is rapid (2L/c = 3.497 s): the pressure jumps by ρcV = 2.287 MPa, a head of 233.2 m of water.');
  await expect(page.getByTestId('wh-line').nth(0)).toHaveText('Elastic pipe: KD/(Et) = 1.962 GPa × 0.5 m / (196.2 GPa × 0.01 m) = 0.5, so c = √(K/ρ ÷ (1 + 0.5)) = 1144 m/s, 18.35% slower than in a rigid pipe (1401 m/s)');
  await expect(page.getByTestId('wh-line').nth(5)).toHaveText('Extra hoop stress in the wall σ = Δp D/(2t) = 2.287 MPa × 0.5 / (2 × 0.01) = 57.18 MPa');
  await both(page, '/lab/waterhammer sudden', findings);

  await page.getByTestId('wh-example-1').click();
  await expect(page.getByTestId('wh-answer')).toHaveText('Closing in 10 s is gradual (2L/c = 1.348 s): the pressure rises by ρLV/t = 0.14 MPa, a head of 14.27 m of water.');
  await expect(page.getByTestId('wh-line').nth(3)).toHaveText('Δp = ρ L V / t_c = 1000 × 1000 × 1.4 / 10 = 0.14 MPa, 6.742% of the sudden-closure rise ρcV = 2.077 MPa');
  await expect(page.getByTestId('wh-e')).toHaveCount(0);
  await both(page, '/lab/waterhammer gradual', findings);

  // The same pipe made elastic: a slower wave, a shorter-lived rapid zone, the same gradual rise.
  await page.getByTestId('wh-pipe-elastic').click();
  await expect(page.getByTestId('wh-answer')).toHaveText('Closing in 10 s is gradual (2L/c = 1.555 s): the pressure rises by ρLV/t = 0.14 MPa, a head of 14.27 m of water.');
  await expect(page.getByTestId('wh-line').nth(0)).toHaveText('Elastic pipe: KD/(Et) = 2.2 GPa × 0.3 m / (200 GPa × 0.01 m) = 0.33, so c = √(K/ρ ÷ (1 + 0.33)) = 1286 m/s, 13.29% slower than in a rigid pipe (1483 m/s)');

  await page.getByTestId('wh-example-2').click();
  await expect(page.getByTestId('wh-answer')).toHaveText('Closing in 1 s is rapid (2L/c = 2.172 s): the pressure jumps by ρcV = 0.5524 MPa, a head of 56.31 m of water.');

  // Mistakes keep the last answer.
  await page.getByTestId('wh-t').fill('20');
  await expect(page.getByTestId('wh-error')).toContainText('Keep the wall thin: t at most a tenth of D');
  await expect(page.getByTestId('wh-answer')).toContainText('0.5524 MPa');
  await page.getByTestId('wh-t').fill('5.3');
  await expect(page.getByTestId('wh-error')).toHaveCount(0);
  await page.getByTestId('wh-tc').fill('-2');
  await expect(page.getByTestId('wh-error')).toContainText('Keep the closing time t_c (s) between 0 and 1000.');
  await page.getByTestId('wh-example-3').click();
  await expect(page.getByTestId('wh-answer')).toHaveText('Closing in 2 s is gradual (2L/c = 1.618 s): the pressure rises by ρLV/t = 1.8 MPa, a head of 183.5 m of water.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=waterhammer&seed=7');
  const set = practiceSet(7, 5, ['waterhammer']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Water hammer');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
