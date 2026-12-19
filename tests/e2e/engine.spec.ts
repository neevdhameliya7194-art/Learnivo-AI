import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The engine lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('IC engine lab: indicated and brake power, efficiencies, two-stroke, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('bsfc');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 415');
  await page.getByTestId('lab-ic').click();
  await expect(page).toHaveURL(/\/lab\/engine$/);

  await expect(page.getByTestId('en-answer')).toHaveText('IP = 8.247 kW and BP = 6.283 kW, so ηm = 76.19%, the brake thermal efficiency is 26.93% and the BSFC is 0.3183 kg/kWh.');
  await expect(page.getByTestId('en-extra')).toHaveText('Indicated thermal efficiency 35.34%, BMEP 5.333 bar, 942.5 cc in all.');
  await both(page, '/lab/engine single cylinder', findings);

  // The same engine as a two-stroke fires twice as often.
  await page.getByTestId('en-two').click();
  await expect(page.getByTestId('en-answer')).toHaveText('IP = 16.49 kW and BP = 6.283 kW, so ηm = 38.1%, the brake thermal efficiency is 26.93% and the BSFC is 0.3183 kg/kWh.');
  await page.getByTestId('en-example-3').click();
  await expect(page.getByTestId('en-answer')).toHaveText('IP = 156.8 kW and BP = 138.2 kW, so ηm = 88.18%, the brake thermal efficiency is 39.03% and the BSFC is 0.217 kg/kWh.');
  await expect(page.getByTestId('en-step-1')).toHaveText('2. A four-stroke cylinder fires once every two revolutions, so the power strokes per second are n N/(60 × 2) = 6 × 2200/120 = 110.');
  await both(page, '/lab/engine truck diesel', findings);
  await page.getByTestId('en-example-1').click();
  await expect(page.getByTestId('en-answer')).toHaveText('IP = 36.19 kW and BP = 26.7 kW, so ηm = 73.78%, the brake thermal efficiency is 24.28% and the BSFC is 0.337 kg/kWh.');

  // Mistakes keep the last answer.
  await page.getByTestId('en-t').fill('150');
  await expect(page.getByTestId('en-error')).toHaveText('The brake power (47.12 kW) is more than the indicated power (36.19 kW), which would make friction power negative. Lower the torque or raise the mean effective pressure. Showing the last answer that worked.');
  await expect(page.getByTestId('en-answer')).toContainText('BP = 26.7 kW');
  await page.getByTestId('en-t').fill('85');
  await page.getByTestId('en-fuel').fill('1.5');
  await page.getByTestId('en-d').fill('60');
  await page.getByTestId('en-l').fill('70');
  await page.getByTestId('en-n').fill('1');
  await page.getByTestId('en-speed').fill('4000');
  await page.getByTestId('en-imep').fill('5');
  await page.getByTestId('en-t').fill('10');
  await page.getByTestId('en-cv').fill('43000');
  await page.getByTestId('en-two').click();
  await expect(page.getByTestId('en-error')).toHaveCount(0);
  await expect(page.getByTestId('en-answer')).toHaveText('IP = 6.597 kW and BP = 4.189 kW, so ηm = 63.49%, the brake thermal efficiency is 23.38% and the BSFC is 0.3581 kg/kWh.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=engine&seed=7');
  const set = practiceSet(7, 5, ['engine']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('IC engine performance');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
