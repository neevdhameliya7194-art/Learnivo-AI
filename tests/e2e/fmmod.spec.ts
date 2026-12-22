import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The FM lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('FM lab: modulation index, Bessel side frequencies, Carson and 1% bandwidth, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('carson');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 556');
  await page.getByTestId('lab-frequency').click();
  await expect(page).toHaveURL(/\/lab\/fmmod$/);

  await expect(page.getByTestId('fmm-answer')).toHaveText(
    "β = Δf/fm = 75/15 = 5 (wideband FM). Carson's rule: B ≈ 2(Δf + fm) = 180 kHz, holding 99.36% of the power. Side frequencies with |Jn(β)| ≥ 0.01 reach n = 8, so the 1% bandwidth is 2·8·15 = 240 kHz. The carrier keeps J0² = 3.154% of the 50 W (into 1 Ω).",
  );
  await expect(page.getByTestId('fmm-table')).toContainText('−0.1776');
  await expect(page.getByTestId('fmm-note')).toHaveText("6 pairs sit inside Carson's band; the 8-pair 1% band is the stricter figure used for high-fidelity channels.");
  await both(page, '/lab/fmmod wideband', findings);

  await page.getByTestId('fmm-example-1').click();
  await expect(page.getByTestId('fmm-answer')).toHaveText(
    "β = Δf/fm = 1/5 = 0.2 (narrowband FM: only the first pair of side frequencies matters). Carson's rule: B ≈ 2(Δf + fm) = 12 kHz, holding 100% of the power. Side frequencies with |Jn(β)| ≥ 0.01 reach n = 1, so the 1% bandwidth is 2·1·5 = 10 kHz. The carrier keeps J0² = 98.01% of the 2 W (into 1 Ω).",
  );
  await expect(page.getByTestId('fmm-note')).toContainText('looks like AM');
  await page.getByTestId('fmm-example-3').click();
  await expect(page.getByTestId('fmm-answer')).toContainText('The carrier all but vanishes (J0(β) ≈ 0)');
  await both(page, '/lab/fmmod carrier null', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('fmm-df').fill('20');
  await page.getByTestId('fmm-fm').fill('1');
  await expect(page.getByTestId('fmm-error')).toContainText('The modulation index β = Δf/fm is 20; keep it at most 15');
  await expect(page.getByTestId('fmm-answer')).toContainText('2.405/1 = 2.405');
  await page.getByTestId('fmm-df').fill('10');
  await page.getByTestId('fmm-fm').fill('10');
  await page.getByTestId('fmm-fc').fill('1000');
  await page.getByTestId('fmm-ac').fill('5');
  await expect(page.getByTestId('fmm-error')).toHaveCount(0);
  await expect(page.getByTestId('fmm-answer')).toHaveText(
    "β = Δf/fm = 10/10 = 1 (wideband FM). Carson's rule: B ≈ 2(Δf + fm) = 40 kHz, holding 99.92% of the power. Side frequencies with |Jn(β)| ≥ 0.01 reach n = 3, so the 1% bandwidth is 2·3·10 = 60 kHz. The carrier keeps J0² = 58.55% of the 12.5 W (into 1 Ω).",
  );

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=fmmod&seed=7');
  const set = practiceSet(7, 5, ['fmmod']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Frequency modulation');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
