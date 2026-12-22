import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The byte stuffing lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Byte stuffing lab: PPP and textbook escapes, the frame, the receiver, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('ppp');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 489');
  await page.getByTestId('lab-byte').click();
  await expect(page).toHaveURL(/\/lab\/bytestuff$/);

  await expect(page.getByTestId('bs-answer')).toHaveText('The frame is 7E 41 7D 5E 42 7D 5D 43 7E: 9 bytes for 5 data bytes, 2 escape bytes added (40% overhead).');
  await expect(page.getByTestId('bs-receiver')).toContainText('gets back 41 7E 42 7D 43, the data that was sent. If every data byte were 7E or 7D the frame would be 12 bytes');
  await expect(page.getByTestId('lab-note')).toHaveText('Data byte 1: 41 is ordinary data, sent as it is.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Data byte 2: 7E looks like the flag, so send 7D then 7E XOR 20 = 5E.');
  await expect(page.getByTestId('bs-table')).toContainText('7D 5D');
  await both(page, '/lab/bytestuff ppp', findings);

  await page.getByTestId('bs-example-1').click();
  await expect(page.getByTestId('bs-answer')).toHaveText('The frame is 7E 41 7D 7E 42 7D 7D 43 7E: 9 bytes for 5 data bytes, 2 escape bytes added (40% overhead).');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Data byte 5: 43 is ordinary data, sent as it is.');

  await page.getByTestId('bs-example-2').click();
  await expect(page.getByTestId('bs-answer')).toHaveText('The frame is 7E 7D 5E 7D 5E 7D 5D 7D 5E 7E: 10 bytes for 4 data bytes, 4 escape bytes added (100% overhead).');
  await page.getByTestId('bs-mode-textbook').click();
  await expect(page.getByTestId('bs-answer')).toHaveText('The frame is 7E 7D 7E 7D 7E 7D 7D 7D 7E 7E: 10 bytes for 4 data bytes, 4 escape bytes added (100% overhead).');
  await both(page, '/lab/bytestuff textbook worst case', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('bs-data').fill('41 G2');
  await expect(page.getByTestId('bs-error')).toHaveText('"G2" is not a byte. Write each byte as two hex digits, 00 to FF. Showing the last answer that worked.');
  await expect(page.getByTestId('bs-answer')).toContainText('4 escape bytes added');
  await page.getByTestId('bs-data').fill('7E 00 00');
  await expect(page.getByTestId('bs-error')).toHaveCount(0);
  await expect(page.getByTestId('bs-answer')).toHaveText('The frame is 7E 7D 7E 00 00 7E: 6 bytes for 3 data bytes, 1 escape byte added (33.33% overhead).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=bytestuff&seed=7');
  const set = practiceSet(7, 5, ['bytestuff']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Byte stuffing');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
