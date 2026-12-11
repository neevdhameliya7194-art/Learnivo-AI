import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Brayton cycle lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Brayton cycle lab: states, work, efficiency, losses, best ratio, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('brayton');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 130');
  await page.getByTestId('lab-brayton').click();
  await expect(page).toHaveURL(/\/lab\/brayton$/);

  await expect(page.getByTestId('br-answer')).toHaveText('Net work 349.2 kJ/kg, thermal efficiency 48.21%, back-work ratio 44.55%.');
  await expect(page.getByTestId('br-states')).toContainText('579.2');
  await expect(page.getByTestId('br-line').nth(5)).toHaveText('Thermal efficiency = net work ÷ heat in = 48.21% (the same as 1 − 1/1.931)');
  await expect(page.getByTestId('br-best')).toContainText('The most net work, 352.8 kJ/kg, comes at a pressure ratio of about 13.');
  await both(page, '/lab/brayton ideal', findings);

  await page.getByTestId('br-example-1').click();
  await expect(page.getByTestId('br-answer')).toHaveText('Net work 236.7 kJ/kg, thermal efficiency 35.07%, back-work ratio 58.24%.');
  await expect(page.getByTestId('br-line').nth(5)).toHaveText('Thermal efficiency = net work ÷ heat in = 35.07% (an ideal cycle would give 48.21%)');
  await page.getByTestId('br-example-2').click();
  await expect(page.getByTestId('br-answer')).toHaveText('The compressor needs more work than the turbine gives (−563 kJ/kg): this cycle cannot run.');
  await expect(page.getByTestId('br-best')).toHaveText('At these temperatures and efficiencies no pressure ratio gives positive net work.');
  await both(page, '/lab/brayton lossy', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('br-rp').fill('1');
  await expect(page.getByTestId('br-error')).toContainText('Keep the pressure ratio between 1.5 and 40.');
  await expect(page.getByTestId('br-answer')).toContainText('this cycle cannot run');
  await page.getByTestId('br-rp').fill('30');
  await expect(page.getByTestId('br-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=brayton&seed=7');
  const set = practiceSet(7, 5, ['brayton']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Brayton cycle efficiency');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
