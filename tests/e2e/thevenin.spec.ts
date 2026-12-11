import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Thévenin lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Thévenin lab: Vth, Rth, Norton, load current, maximum power, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('norton');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 142');
  await page.getByTestId('lab-thévenin').click();
  await expect(page).toHaveURL(/\/lab\/thevenin$/);

  await expect(page.getByTestId('th-answer')).toHaveText('Thévenin equivalent: 9 V in series with 5 Ω. With RL = 5 Ω, IL = 900 mA.');
  await expect(page.getByTestId('th-line')).toHaveText([
    'Vth (open circuit, no current in R3) = Vs × R2 ÷ (R1 + R2) = 12 V × 12 Ω ÷ (4 Ω + 12 Ω) = 9 V',
    'Rth (source replaced by a wire) = R1 ∥ R2 + R3 = 3 Ω + 2 Ω = 5 Ω',
    'Norton current In = Vth ÷ Rth = 1.8 A, with the same Rth in parallel',
    'Load current IL = Vth ÷ (Rth + RL) = 9 V ÷ (5 Ω + 5 Ω) = 900 mA',
    'Load voltage VL = IL × RL = 4.5 V; load power PL = IL² × RL = 4.05 W',
    'Maximum power transfer when RL = Rth = 5 Ω: Pmax = Vth² ÷ (4 Rth) = 4.05 W',
  ]);
  await expect(page.getByTestId('th-efficiency')).toContainText('the load gets 100.0% of that maximum');
  await both(page, '/lab/thevenin textbook', findings);

  await page.getByTestId('th-example-1').click();
  await expect(page.getByTestId('th-answer')).toHaveText('Thévenin equivalent: 6.875 V in series with 1.157 kΩ. With RL = 1 kΩ, IL = 3.187 mA.');
  await page.getByTestId('th-example-2').click();
  await expect(page.getByTestId('th-answer')).toHaveText('Thévenin equivalent: 2.5 V in series with 5 Ω. With RL = 3 Ω, IL = 312.5 mA.');
  await expect(page.getByTestId('th-efficiency')).toContainText('the load gets 93.8% of that maximum');
  await both(page, '/lab/thevenin no series resistor', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('th-r1').fill('0');
  await expect(page.getByTestId('th-error')).toContainText('R1 must be more than 0.');
  await expect(page.getByTestId('th-answer')).toContainText('2.5 V in series with 5 Ω');
  await page.getByTestId('th-r1').fill('10');
  await expect(page.getByTestId('th-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=thevenin&seed=7');
  const set = practiceSet(7, 5, ['thevenin']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Thévenin equivalent');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
