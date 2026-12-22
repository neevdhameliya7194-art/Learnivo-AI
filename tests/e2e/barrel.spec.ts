import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The barrel shifter lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Barrel shifter lab: stages, shifts as arithmetic, rotation, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('barrel');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 543');
  await page.getByTestId('lab-barrel').click();
  await expect(page).toHaveURL(/\/lab\/barrel$/);

  await expect(page.getByTestId('bs-answer')).toHaveText(
    'Arithmetic right by 5 (101 in binary, so the stages shifting by 1 and 4 are used): 10110011 → 11111101. An 8-bit barrel shifter needs 3 stages of 8 two-input multiplexers, 24 in all, and every shift passes through 3 multiplexer levels.',
  );
  await expect(page.getByTestId('bs-meaning')).toHaveText('Signed (two’s complement): −77 ÷ 32 = −3, rounded down (towards −∞, not towards 0).');
  await expect(page.getByTestId('bs-lost')).toHaveText('Bits shifted out and lost: 10011.');
  await expect(page.getByTestId('lab-note')).toHaveText('Input 10110011, shift amount 5 = 101 in binary: one stage per amount bit.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Stage 2 (by 2): amount bit 1 is 0, so the word passes straight through: 11011001.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Stage 3 (by 4): amount bit 2 is 1, so every multiplexer takes the input 4 places away, filling with copies of the sign bit 1: 11011001 → 11111101.');
  await both(page, '/lab/barrel arithmetic right', findings);

  await page.getByTestId('bs-mode-lsr').click();
  await expect(page.getByTestId('bs-answer')).toContainText('10110011 → 00000101');
  await expect(page.getByTestId('bs-meaning')).toHaveText('Unsigned: 179 ÷ 32 = 5, rounded down.');

  await page.getByTestId('bs-example-3').click();
  await expect(page.getByTestId('bs-answer')).toHaveText(
    'Rotate right by 9 (1001 in binary, so the stages shifting by 1 and 8 are used): 1110000010100001 → 0101000011110000. A 16-bit barrel shifter needs 4 stages of 16 two-input multiplexers, 64 in all, and every shift passes through 4 multiplexer levels.',
  );
  await expect(page.getByTestId('bs-lost')).toHaveCount(0);
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/barrel 16-bit rotate', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('bs-amount').fill('16');
  await expect(page.getByTestId('bs-error')).toHaveText('A 16-bit barrel shifter shifts by 0 to 15. Showing the last answer that worked.');
  await expect(page.getByTestId('bs-answer')).toContainText('→ 0101000011110000');
  await page.getByTestId('bs-word').fill('00010110');
  await page.getByTestId('bs-amount').fill('2');
  await page.getByTestId('bs-mode-lsl').click();
  await expect(page.getByTestId('bs-error')).toHaveCount(0);
  await expect(page.getByTestId('bs-meaning')).toHaveText('Unsigned: 22 × 4 = 88, multiplying by 2^2.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=barrel&seed=7');
  const set = practiceSet(7, 5, ['barrel']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Barrel shifter');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
