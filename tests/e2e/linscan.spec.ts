import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The linear-scan register allocation lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Linear-scan lab: spilling, registers over time, pressure, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('furthest');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 832');
  await page.getByTestId('lab-linear-scan').click();
  await expect(page).toHaveURL(/\/lab\/linscan$/);

  await expect(page.getByTestId('ln-answer')).toHaveText('With 3 registers, 1 of 7 variables is spilled to memory: a. Holding all of them would need 4.');
  for (let i = 0; i < 3; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('No register is free for d (4 to 12). a ends furthest away, at 14: spill a to memory and give R1 to d.');
  await expect(page.getByTestId('ln-held')).toHaveText('Registers now: R1 d, R2 b, R3 c.');
  await expect(page.getByTestId('ln-pressure')).toHaveText('Register pressure: at instruction 4, 4 variables are live at once, so 4 registers would hold everything.');
  await both(page, '/lab/linscan spill', findings);
  await page.getByTestId('ln-example-1').click();
  await expect(page.getByTestId('ln-answer')).toHaveText('With 4 registers, every variable gets a register. At most 4 are live at once.');
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/linscan no spill', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ln-regs').fill('0');
  await expect(page.getByTestId('ln-error')).toContainText('Registers must be a whole number from 1 to 6. Showing the last answer that worked.');
  await expect(page.getByTestId('ln-answer')).toContainText('every variable gets a register');
  await page.getByTestId('ln-example-3').click();
  await expect(page.getByTestId('ln-error')).toHaveCount(0);
  await expect(page.getByTestId('ln-answer')).toContainText('spilled to memory: c.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=linscan&seed=7');
  const set = practiceSet(7, 5, ['linscan']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Linear-scan register allocation');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
