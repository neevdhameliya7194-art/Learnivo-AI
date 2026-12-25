import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Francis turbine lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Francis turbine lab: velocity triangles, blade angles, efficiency, power, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('inward');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 718');
  await page.getByTestId('lab-francis').click();
  await expect(page).toHaveURL(/\/lab\/francis$/);

  await expect(page.getByTestId('fr-answer')).toHaveText('The rim runs at u₁ = 25.13 m/s and the water enters at V₁ = 23.27 m/s, with a whirl of 21.86 m/s and a velocity of flow of 7.958 m/s. The runner blades need θ = 112.3° at inlet and φ = 32.34° at outlet. The runner takes 56.01 m of the 60 m head: hydraulic efficiency 93.36%, runner power 1648 kW. The specific speed is 97.26, inside the usual Francis range of 60 to 300.');
  await expect(page.getByTestId('fr-step-0')).toHaveText('Rim speeds: u₁ = πD₁N/60 = π × 1.2 × 400/60 = 25.13 m/s at inlet and u₂ = πD₂N/60 = 12.57 m/s at outlet.');
  await expect(page.getByTestId('fr-step-1')).toHaveText('Velocity of flow: Vf₁ = Q/(πD₁B₁) = 3/(π × 1.2 × 0.1) = 7.958 m/s, kept the same at outlet.');
  await expect(page.getByTestId('fr-step-2')).toHaveText('Guide vanes at α = 20°: whirl Vw₁ = Vf₁/tan α = 21.86 m/s and absolute velocity V₁ = Vf₁/sin α = 23.27 m/s.');
  await expect(page.getByTestId('fr-step-3')).toHaveText('Blade angle at inlet. The rim is faster than the whirl, so the blade leans forward: θ = 180° − tan⁻¹(Vf₁/(u₁ − Vw₁)) = 180° − tan⁻¹(7.958/3.269) = 112.3°. Relative velocity Vr₁ = 8.603 m/s.');
  await expect(page.getByTestId('fr-step-4')).toHaveText('Outlet with radial discharge (Vw₂ = 0): tan φ = Vf₂/u₂ = 7.958/12.57, φ = 32.34°, Vr₂ = 14.87 m/s. Outlet width for the same Vf: B₂ = B₁D₁/D₂ = 0.2 m.');
  await expect(page.getByTestId('fr-step-5')).toHaveText('Head taken by the runner = Vw₁u₁/g = 21.86 × 25.13/9.81 = 56.01 m; hydraulic efficiency = 56.01/60 = 93.36%.');
  await expect(page.getByTestId('fr-step-6')).toHaveText('Runner power = ρQ·Vw₁u₁ = 1648 kW; specific speed Ns = N√P/H^(5/4) = 97.26.');
  await expect(page.getByTestId('fr-step-7')).toHaveText('Where the rest of the head goes: 3.228 m leaves as velocity head V₂²/2g and 0.7586 m is lost in friction and shock.');
  await expect(page.getByTestId('fr-ratios')).toContainText('Whirl Vw₁ = 21.86 m/s, flow Vf = 7.958 m/s.');
  await both(page, '/lab/francis fast runner', findings);

  await page.getByTestId('fr-example-1').click();
  await expect(page.getByTestId('fr-answer')).toHaveText('The rim runs at u₁ = 19.63 m/s and the water enters at V₁ = 21.86 m/s, with a whirl of 21.12 m/s and a velocity of flow of 5.659 m/s. The runner blades need θ = 75.3° at inlet and φ = 29.96° at outlet. The runner takes 42.27 m of the 45 m head: hydraulic efficiency 93.93%, runner power 1659 kW. The specific speed is 87.36, inside the usual Francis range of 60 to 300.');
  await expect(page.getByTestId('fr-step-3')).toHaveText('Blade angle at inlet. The whirl is faster than the rim, so tan θ = Vf₁/(Vw₁ − u₁) = 5.659/1.484 and θ = 75.3°. Relative velocity Vr₁ = 5.85 m/s.');
  await both(page, '/lab/francis acute blade', findings);

  await page.getByTestId('fr-example-2').click();
  await expect(page.getByTestId('fr-answer')).toHaveText('The rim runs at u₁ = 15.71 m/s and the water enters at V₁ = 11.3 m/s, with a whirl of 10.24 m/s and a velocity of flow of 4.775 m/s. The runner blades need θ = 138.9° at inlet and φ = 26.87° at outlet. The runner takes 16.4 m of the 20 m head: hydraulic efficiency 81.98%, runner power 96.5 kW. The specific speed is 139.4, inside the usual Francis range of 60 to 300.');

  await page.getByTestId('fr-example-3').click();
  await expect(page.getByTestId('fr-answer')).toHaveText('The rim runs at u₁ = 15.71 m/s and the water enters at V₁ = 8.253 m/s, with a whirl of 6.322 m/s and a velocity of flow of 5.305 m/s. The runner blades need θ = 150.5° at inlet and φ = 29.37° at outlet. The runner takes 10.12 m of the 12 m head: hydraulic efficiency 84.36%, runner power 1986 kW. The specific speed is 299.3, inside the usual Francis range of 60 to 300.');
  await both(page, '/lab/francis low head', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('fr-example-0').click();
  await page.getByTestId('fr-guide').fill('90');
  await expect(page.getByTestId('fr-error')).toHaveText('Type a guide vane angle from 5° to 80°. Showing the last answer that worked.');
  await expect(page.getByTestId('fr-answer')).toContainText('runner power 1648 kW');
  await page.getByTestId('fr-guide').fill('20');
  await page.getByTestId('fr-inner').fill('1.5');
  await expect(page.getByTestId('fr-error')).toHaveText('Type an inner (outlet) diameter above 0 and smaller than the outer diameter of 1.2 m: the water flows inward. Showing the last answer that worked.');
  await page.getByTestId('fr-inner').fill('0.6');
  await page.getByTestId('fr-head').fill('40');
  await expect(page.getByTestId('fr-error')).toHaveText('With these values the runner would take 56.01 m and the water would leave with 3.228 m of velocity head: more than the 40 m available. Lower the speed or the flow, or open the guide vanes (a larger angle). Showing the last answer that worked.');
  await expect(page.getByTestId('fr-answer')).toContainText('runner power 1648 kW');
  await both(page, '/lab/francis with error', findings);
  await page.getByTestId('fr-head').fill('abc');
  await expect(page.getByTestId('fr-error')).toHaveText('Type a net head from 1 to 1000 m. Showing the last answer that worked.');
  await page.getByTestId('fr-head').fill('200');
  await expect(page.getByTestId('fr-error')).toHaveCount(0);
  await expect(page.getByTestId('fr-answer')).toContainText('The runner takes 56.01 m of the 200 m head: hydraulic efficiency 28.01%, runner power 1648 kW. The specific speed is 21.59, below the usual Francis range of 60 to 300, where a Pelton wheel suits better.');
  // A flat, wide triangle still fits on a phone.
  await page.getByTestId('fr-guide').fill('6');
  await page.getByTestId('fr-flow').fill('0.5');
  await expect(page.getByTestId('fr-error')).toHaveCount(0);
  await both(page, '/lab/francis flat triangle', findings);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=francis&seed=7');
  const set = practiceSet(7, 5, ['francis']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Francis turbine: velocity triangles');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
