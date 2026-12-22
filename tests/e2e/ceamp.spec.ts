import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The common-emitter amplifier lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Common-emitter amplifier lab: bypassed and unbypassed RE, exact DC, source and load, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('bypassed');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 531');
  await page.getByTestId('lab-common-emitter').click();
  await expect(page).toHaveURL(/\/lab\/ceamp$/);

  await expect(page.getByTestId('ce-answer')).toHaveText('Av = −367.9 with RE bypassed: Zi = 1.35 kΩ, Zo = 6.8 kΩ, IE = 1.407 mA.');
  await expect(page.getByTestId('ce-line').nth(2)).toHaveText('re = 26 mV / IE = 26 / 1.407 = 18.48 Ω, so βre = 1.664 kΩ');
  await expect(page.getByTestId('ce-line').nth(5)).toHaveText('Av = −RC / re = −6.8 kΩ / 18.48 Ω = −367.9 (no load)');
  await both(page, '/lab/ceamp bypassed', findings);

  // The same stage with the exact Thévenin DC analysis.
  await page.getByTestId('ce-method-exact').click();
  await expect(page.getByTestId('ce-answer')).toHaveText('Av = −349.6 with RE bypassed: Zi = 1.406 kΩ, Zo = 6.8 kΩ, IE = 1.337 mA.');
  await expect(page.getByTestId('ce-line').nth(0)).toHaveText('DC (exact): RTh = R1 ‖ R2 = 7.153 kΩ, ETh = 2.81 V, IB = (ETh − 0.7)/(RTh + (β + 1)RE) = 14.69 µA, IE = (β + 1)IB = 1.337 mA');

  await page.getByTestId('ce-example-1').click();
  await expect(page.getByTestId('ce-answer')).toHaveText('Av = −2.053 with RE not bypassed: Zi = 15.17 kΩ, Zo = 3.3 kΩ, IE = 2.942 mA.');
  await expect(page.getByTestId('ce-line').nth(6)).toHaveText('Current gain Ai = −Av Zi/RL = 3.114');
  await both(page, '/lab/ceamp unbypassed', findings);

  await page.getByTestId('ce-example-2').click();
  await expect(page.getByTestId('ce-answer')).toHaveText('Av = −98.1 with RE bypassed: Zi = 1.842 kΩ, Zo = 3.3 kΩ, IE = 1.316 mA.');
  await expect(page.getByTestId('ce-line').nth(6)).toHaveText('From the source: Avs = Av × Zi/(Zi + Rs) = −98.1 × 1.842/2.442 = −74');

  // Mistakes keep the last answer.
  await page.getByTestId('ce-example-0').click();
  await page.getByTestId('ce-rc').fill('16');
  await expect(page.getByTestId('ce-error')).toContainText('With these values VCE would be −2.616 V, so the transistor saturates and cannot amplify.');
  await expect(page.getByTestId('ce-answer')).toContainText('Av = −367.9');
  await page.getByTestId('ce-rc').fill('6.8');
  await expect(page.getByTestId('ce-error')).toHaveCount(0);
  await page.getByTestId('ce-beta').fill('5');
  await expect(page.getByTestId('ce-error')).toContainText('Keep β between 10 and 1000.');
  await page.getByTestId('ce-example-3').click();
  await expect(page.getByTestId('ce-answer')).toHaveText('Av = −202.9 with RE bypassed: Zi = 511.9 Ω, Zo = 2.2 kΩ, IE = 2.398 mA.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=ceamp&seed=7');
  const set = practiceSet(7, 5, ['ceamp']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Common-emitter amplifier');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
