import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The effectiveness–NTU lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Effectiveness–NTU lab: three arrangements, outlets, limits, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('ntu method');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 793');
  await page.getByTestId('lab-effectiveness–ntu').click();
  await expect(page).toHaveURL(/\/lab\/ntu$/);

  await expect(page.getByTestId('nt-answer')).toHaveText('The exchanger moves 138.2 kW, 69.08% of the 200 kW that is possible. The hot stream leaves at 50.92 °C and the cold stream at 54.54 °C.');
  await expect(page.getByTestId('nt-step-c')).toHaveText('1. Cmin = 2000 W/K (the hot stream), so C = 2000 ÷ 4000 = 0.5.');
  await expect(page.getByTestId('nt-step-ntu')).toHaveText('2. NTU = U·A ÷ Cmin = 300 × 10 ÷ 2000 = 1.5.');
  await expect(page.getByTestId('nt-cross')).toHaveText('The cold stream leaves hotter than the hot stream leaves. Parallel flow can never do that.');
  await both(page, '/lab/ntu counter-flow', findings);

  // The same exchanger piped in parallel moves less.
  await page.getByTestId('nt-flow-parallel').click();
  await expect(page.getByTestId('nt-answer')).toHaveText('The exchanger moves 119.3 kW, 59.64% of the 200 kW that is possible. The hot stream leaves at 60.36 °C and the cold stream at 49.82 °C.');
  await expect(page.getByTestId('nt-cross')).toHaveCount(0);
  await expect(page.getByTestId('nt-limit')).toHaveText('However large the area, this arrangement cannot pass ε = 0.6667 at this C.');
  await both(page, '/lab/ntu parallel', findings);

  await page.getByTestId('nt-example-2').click();
  await expect(page.getByTestId('nt-step-eff')).toHaveText('3. With C = 1, ε = NTU ÷ (1 + NTU) = 0.75.');
  await page.getByTestId('nt-example-3').click();
  await expect(page.getByTestId('nt-answer')).toContainText('moves 216.6 kW, 69.31% of the 312.5 kW');
  await both(page, '/lab/ntu shell and tube', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('nt-hotIn').fill('20');
  await expect(page.getByTestId('nt-error')).toHaveText('The hot stream must enter hotter than the cold one. Showing the last answer that worked.');
  await expect(page.getByTestId('nt-answer')).toContainText('216.6 kW');
  await page.getByTestId('nt-hotIn').fill('125');
  await expect(page.getByTestId('nt-error')).toHaveCount(0);
  await expect(page.getByTestId('nt-answer')).toContainText('69.31% of the 250 kW');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=ntu&seed=7');
  const set = practiceSet(7, 5, ['ntu']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Effectiveness–NTU method');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
