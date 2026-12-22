import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The critical radius of insulation lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Insulation lab: critical radius of a wire, pipe and sphere, the break-even thickness, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('insulation');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 544');
  await page.getByTestId('lab-insulation').click();
  await expect(page).toHaveURL(/\/lab\/insulation$/);

  // A thin wire: the plastic cover nearly doubles the heat loss.
  await expect(page.getByTestId('ins-answer')).toHaveText('r_c = 12.5 mm; 2 mm of insulation raises the heat flow by 88.59%: Q = 10.66 W/m against 5.655 W/m bare.');
  await expect(page.getByTestId('ins-line').nth(2)).toHaveText('Per metre: insulation ln(r2/r1)/(2πk) = 0.899 K·m/W, outside film 1/(2π r2 h) = 3.789 K·m/W, total 4.688 K·m/W');
  await expect(page.getByTestId('ins-line').nth(5)).toHaveText('r1 = 1.5 mm is below r_c, so adding insulation first raises the loss, up to 15.1 W/m at r = r_c');
  await both(page, '/lab/insulation wire', findings);

  // A steam pipe well above r_c.
  await page.getByTestId('ins-example-1').click();
  await expect(page.getByTestId('ins-answer')).toHaveText('r_c = 4 mm; 40 mm of insulation cuts the heat flow by 87.35%: Q = 69.57 W/m against 549.8 W/m bare.');
  await expect(page.getByTestId('ins-line').nth(4)).toHaveText('Outside surface of the insulation: T = T∞ + Q × film resistance = 37.3 °C');

  // A sphere between k/h and 2k/h: insulation pays back after 10.5 mm.
  await page.getByTestId('ins-example-2').click();
  await expect(page.getByTestId('ins-answer')).toHaveText('r_c = 10 mm; 10 mm of insulation raises the heat flow by 0.6969%: Q = 0.248 W against 0.2463 W bare.');
  await expect(page.getByTestId('ins-line').nth(6)).toHaveText('The loss is back to the bare value at r2 = 17.5 mm, a thickness of 10.5 mm; only thicker insulation saves heat');
  await both(page, '/lab/insulation sphere', findings);

  // The wire as a sphere: below k/h, never pays back.
  await page.getByTestId('ins-example-0').click();
  await page.getByTestId('ins-shape-sphere').click();
  await expect(page.getByTestId('ins-line').nth(6)).toHaveText('Even very thick insulation never brings the loss below the bare 0.01696 W (for a sphere this happens when r1 ≤ k/h)');

  // A chilled line gains heat.
  await page.getByTestId('ins-example-3').click();
  await expect(page.getByTestId('ins-answer')).toHaveText('r_c = 4 mm; 10 mm of insulation cuts the heat flow by 55.21%: Q = −11.26 W/m against −25.13 W/m bare.');

  // Mistakes keep the last answer.
  await page.getByTestId('ins-tinf').fill('-10');
  await expect(page.getByTestId('ins-error')).toHaveText('Make Ti and T∞ different, or no heat flows. Showing the last answer that worked.');
  await expect(page.getByTestId('ins-answer')).toContainText('−11.26 W/m');
  await page.getByTestId('ins-tinf').fill('30');
  await page.getByTestId('ins-k').fill('0');
  await expect(page.getByTestId('ins-error')).toHaveText('Keep the insulation conductivity k (W/m·K) between 0.005 and 400. Showing the last answer that worked.');
  await both(page, '/lab/insulation error', findings);
  await page.getByTestId('ins-k').fill('0.04');
  await expect(page.getByTestId('ins-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=insulation&seed=7');
  const set = practiceSet(7, 5, ['insulation']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Critical radius of insulation');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
