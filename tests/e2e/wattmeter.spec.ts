import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The two-wattmeter lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Two-wattmeter lab: readings from the load, power factor from the readings, zero and negative readings, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('wattmeter');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 556');
  await page.getByTestId('lab-two-wattmeter').click();
  await expect(page).toHaveURL(/\/lab\/wattmeter$/);

  await expect(page.getByTestId('wm-answer')).toHaveText(
    'At power factor 0.8 lagging the wattmeters read W1 = 3.971 kW and W2 = 1.571 kW: P = W1 + W2 = 5.543 kW and Q = √3(W1 − W2) = 4.157 kVAR.',
  );
  await expect(page.getByTestId('wm-steps')).toContainText('W1 = VL × IL × cos(30° − φ) = 400 × 10 × cos(−6.87°) = 3.971 kW.');
  await expect(page.getByTestId('wm-angles')).toHaveText('Angle IR to VRB = 30° − φ = −6.87°; angle IY to VYB = 30° + φ = 66.87°.');
  await expect(page.getByTestId('wm-table')).toContainText('6.928 kVA');
  await both(page, '/lab/wattmeter load', findings);

  await page.getByTestId('wm-example-1').click();
  await expect(page.getByTestId('wm-note')).toHaveText('At power factor 0.5 (φ = 60°) W2 reads zero and the other wattmeter carries all the power.');
  await page.getByTestId('wm-example-2').click();
  await expect(page.getByTestId('wm-answer')).toContainText('W2 = −868.6 W');
  await expect(page.getByTestId('wm-note')).toContainText('so W2 reads negative');
  await page.getByTestId('wm-example-3').click();
  await expect(page.getByTestId('wm-answer')).toContainText('W1 = 1.571 kW and W2 = 3.971 kW');

  await page.getByTestId('wm-example-5').click();
  await expect(page.getByTestId('wm-answer')).toHaveText('Readings of 5 kW and −1 kW give P = 4 kW and φ = 68.95°: power factor 0.3592 lagging, line current 16.07 A.');
  await both(page, '/lab/wattmeter readings', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('wm-w2').fill('-6000');
  await expect(page.getByTestId('wm-error')).toContainText('W1 + W2 is the total power taken by the load, so it must be more than zero.');
  await expect(page.getByTestId('wm-error')).toContainText('Showing the last answer that worked.');
  await expect(page.getByTestId('wm-answer')).toContainText('line current 16.07 A');
  await page.getByTestId('wm-w1').fill('2000');
  await page.getByTestId('wm-w2').fill('1000');
  await expect(page.getByTestId('wm-error')).toHaveCount(0);
  await expect(page.getByTestId('wm-answer')).toHaveText('Readings of 2 kW and 1 kW give P = 3 kW and φ = 30°: power factor 0.866 lagging, line current 5 A.');
  await page.getByTestId('wm-mode-load').click();
  await page.getByTestId('wm-pf').fill('1.5');
  await expect(page.getByTestId('wm-error')).toContainText('The power factor is a number from 0 to 1, like 0.8.');
  await page.getByTestId('wm-pf').fill('1');
  await expect(page.getByTestId('wm-answer')).toHaveText(
    'At power factor 1 (unity) the wattmeters read W1 = 3.464 kW and W2 = 3.464 kW: P = W1 + W2 = 6.928 kW and Q = √3(W1 − W2) = 0 VAR.',
  );

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=wattmeter&seed=7');
  const set = practiceSet(7, 5, ['wattmeter']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Two-wattmeter method');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
