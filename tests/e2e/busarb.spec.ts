import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The bus arbitration lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('bus arbitration lab: daisy chain starvation, polling rotation, control lines, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('arbitration');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 554');
  await page.getByTestId('lab-bus').click();
  await expect(page).toHaveURL(/\/lab\/busarb$/);

  await expect(page.getByTestId('ba-answer')).toHaveText(
    'Daisy chain: mean wait 2.4 cycles, longest 7 (device 4). Polling: mean wait 2 cycles, longest 3 (device 4). Control lines for 4 devices: daisy chain 3, polling 4, independent requests 9.',
  );
  await expect(page.getByTestId('ba-grants')).toContainText('Daisy chain: D1 0–2 (waited 0), D1 2–4 (waited 0), D1 4–6 (waited 0), D2 6–7 (waited 5), D4 7–9 (waited 7). Mean wait 2.4 cycles.');
  await expect(page.getByTestId('ba-grants')).toContainText('Polling: D1 0–2 (waited 0), D2 2–3 (waited 1), D4 3–5 (waited 3), D1 5–7 (waited 3), D1 7–9 (waited 3). Mean wait 2 cycles.');
  await expect(page.getByTestId('ba-lines')).toContainText('Polling: 4 (⌈log₂ 4⌉ = 2 count lines, plus bus request and bus busy).');
  await both(page, '/lab/busarb device 1 hogs', findings);

  await page.getByTestId('ba-example-1').click();
  await expect(page.getByTestId('ba-answer')).toHaveText(
    'Daisy chain: mean wait 4.5 cycles, longest 9 (device 4). Polling: mean wait 4.5 cycles, longest 9 (device 4). Control lines for 4 devices: daisy chain 3, polling 4, independent requests 9.',
  );
  await page.getByTestId('ba-example-2').click();
  await expect(page.getByTestId('ba-answer')).toHaveText(
    'Daisy chain: mean wait 3.571 cycles, longest 11 (device 8). Polling: mean wait 3.429 cycles, longest 9 (device 8). Control lines for 8 devices: daisy chain 3, polling 5, independent requests 17.',
  );
  await expect(page.getByTestId('ba-grants')).toContainText('D8 10–12 (waited 10), D8 12–13 (waited 11)');
  await both(page, '/lab/busarb 8 devices', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ba-requests').fill('9 0 2; 1 0 1');
  await expect(page.getByTestId('ba-error')).toHaveText('Device numbers must be from 1 to 8. Showing the last answer that worked.');
  await expect(page.getByTestId('ba-answer')).toContainText('mean wait 3.571 cycles');
  await page.getByTestId('ba-requests').fill('8 0 2; 1 0 1');
  await expect(page.getByTestId('ba-error')).toHaveCount(0);
  await expect(page.getByTestId('ba-answer')).toContainText('Daisy chain: mean wait 0.5 cycles, longest 1 (device 8).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=busarb&seed=7');
  const set = practiceSet(7, 5, ['busarb']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Bus arbitration');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
